from datetime import datetime
from uuid import UUID

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import DeviceNotFoundError, NotATagError
from ips.domains.devices.models import Device, DeviceType
from ips.domains.devices.repository import DeviceRepository
from ips.domains.telemetry.models import TelemetryMessage, TelemetryMessageType
from ips.domains.telemetry.repository import TelemetryRepository
from ips.domains.wifi_networks.errors import WifiNetworkNotFoundError
from ips.domains.wifi_networks.messages import WIFI_SCANS_TOPIC, WifiScanMessage
from ips.domains.wifi_networks.models import WifiMeasurement, WifiNetwork
from ips.domains.wifi_networks.repository import WifiNetworkRepository
from ips.domains.wifi_networks.schemas import (
  WifiMeasurementBriefResponse,
  WifiMeasurementCreate,
  WifiMeasurementResponse,
  WifiNetworkCreate,
  WifiNetworkResponse,
  WifiScanMeasurement,
)
from ips.errors.exceptions import ServiceUnavailableError
from ips.realtime.mqtt.publisher import MqttPublisher
from ips.realtime.ws.hub import WebSocketHub

log = structlog.get_logger(__name__)


def network_response(
  network: WifiNetwork, latest_measurement: WifiMeasurement | None
) -> WifiNetworkResponse:
  return WifiNetworkResponse(
    id=network.id,
    mac=str(network.mac),
    ssid=network.ssid,
    channel=network.channel,
    last_measurement=WifiMeasurementBriefResponse(
      rssi_dbm=latest_measurement.rssi_dbm,
      measured_at=latest_measurement.measured_at,
    )
    if latest_measurement
    else None,
    created_at=network.created_at,
    updated_at=network.updated_at,
  )


class WifiNetworkService:
  # MQTT ingestion passes the hub from the lifespan; REST reads publish nothing.
  def __init__(self, session: AsyncSession, hub: WebSocketHub | None = None) -> None:
    self.session = session
    self.hub = hub
    self.networks = WifiNetworkRepository(session)
    self.devices = DeviceRepository(session)
    self.telemetry = TelemetryRepository(session)

  async def list_wifi_networks(self, map_id: UUID | None = None) -> list[WifiNetworkResponse]:
    rows = await self.networks.list_with_latest_measurement(map_id=map_id)
    return [network_response(*row) for row in rows]

  async def get_wifi_network(self, network_id: UUID) -> WifiNetworkResponse:
    row = await self.networks.get_with_latest_measurement(network_id)
    if row is None:
      raise WifiNetworkNotFoundError(network_id)
    return network_response(*row)

  async def list_measurements(
    self, network_id: UUID, limit: int, before: datetime | None = None
  ) -> list[WifiMeasurementResponse]:
    if await self.networks.get(network_id) is None:
      raise WifiNetworkNotFoundError(network_id)
    measurements = await self.networks.list_measurements(network_id, limit, before)
    return [WifiMeasurementResponse.model_validate(item) for item in measurements]

  async def create_wifi_scan(
    self, device_id: UUID, data: WifiNetworkCreate, telemetry_message_id: UUID
  ) -> UUID:
    if not await self.devices.exists(device_id):
      raise DeviceNotFoundError(device_id)

    wifi_net = await self.networks.find_by_mac(data.mac)
    if wifi_net is None:
      wifi_net = WifiNetwork(
        mac=data.mac,
        ssid=data.ssid,
        channel=data.channel,
      )
      await self.networks.add_network(wifi_net)
    else:
      wifi_net.ssid = data.ssid
      wifi_net.channel = data.channel

    for item in data.measurements:
      measurement = WifiMeasurement(
        telemetry_message_id=telemetry_message_id,
        wifi_network_id=wifi_net.id,
        measured_at=item.measured_at,
        rssi_dbm=item.rssi_dbm,
      )
      self.session.add(measurement)
    return wifi_net.id

  async def record_scans_telemetry(self, mac: str, scans: list[WifiScanMeasurement]) -> None:
    device = await self.devices.find_by_mac(mac)
    if device is None:
      log.debug("device_not_found_for_telemetry", mac=mac)
      return
    # An empty scan is still published, so a dashboard waiting for the result stops waiting.
    if not scans:
      self._publish_scan(device.id, [])
      return
    message = TelemetryMessage(
      device_id=device.id,
      type=TelemetryMessageType.UWB_WIFI,
      reported_at=scans[0].measured_at,
      map_id=device.pinned_map_id,
    )
    await self.telemetry.add(message)
    await self.session.flush()

    network_ids: list[UUID] = []
    for item in scans:
      scan_data = WifiNetworkCreate(
        mac=item.mac,
        ssid=item.ssid,
        channel=item.channel,
        measurements=[
          WifiMeasurementCreate(
            measured_at=item.measured_at,
            rssi_dbm=item.rssi_dbm,
          )
        ],
      )
      network_ids.append(
        await self.create_wifi_scan(
          device_id=device.id, data=scan_data, telemetry_message_id=message.id
        )
      )
    await self.session.commit()

    if self.hub is not None:
      rows = await self.networks.list_with_latest_measurement(network_ids=network_ids)
      self._publish_scan(device.id, [network_response(*row) for row in rows])

  def _publish_scan(self, device_id: UUID, networks: list[WifiNetworkResponse]) -> None:
    if self.hub is not None:
      self.hub.publish(WIFI_SCANS_TOPIC, WifiScanMessage(device_id=device_id, networks=networks))


class WifiScanService:
  """Wi-Fi scans a user starts from the dashboard. The tag answers over MQTT later."""

  def __init__(self, session: AsyncSession, publisher: MqttPublisher) -> None:
    self.session = session
    self.publisher = publisher
    self.devices = DeviceRepository(session)
    self.networks = WifiNetworkRepository(session)

  async def request_scan(self, device_id: UUID) -> None:
    tag = await self.find_tag(device_id)
    self.publisher.send_scan_command(str(tag.mac))
    log.info("wifi_scan_requested", device_id=str(device_id))

  async def get_scan_config(self, device_id: UUID) -> list[WifiNetworkResponse]:
    await self.find_tag(device_id)
    network_ids = await self.networks.list_scan_network_ids(device_id)
    rows = await self.networks.list_with_latest_measurement(network_ids=network_ids)
    return [network_response(*row) for row in rows]

  async def set_scan_config(
    self, device_id: UUID, network_ids: list[UUID]
  ) -> list[WifiNetworkResponse]:
    tag = await self.find_tag(device_id)
    unique_ids = list(dict.fromkeys(network_ids))
    found = {network.id for network in await self.networks.list_by_ids(unique_ids)}
    for network_id in unique_ids:
      if network_id not in found:
        raise WifiNetworkNotFoundError(network_id)
    # Checked before saving: otherwise a 503 would leave a selection the tag never received.
    if not self.publisher.is_connected:
      raise ServiceUnavailableError("MQTT broker is unavailable")

    await self.networks.replace_scan_networks(device_id, unique_ids)
    await self.session.commit()

    rows = await self.networks.list_with_latest_measurement(network_ids=unique_ids)
    networks = [network_response(*row) for row in rows]
    self.publisher.send_scan_config(str(tag.mac), networks)
    log.info("wifi_scan_config_set", device_id=str(device_id), network_count=len(networks))
    return networks

  async def find_tag(self, device_id: UUID) -> Device:
    device = await self.devices.get(device_id)
    if device is None:
      raise DeviceNotFoundError(device_id)
    if device.type != DeviceType.TAG:
      raise NotATagError(device_id)
    return device
