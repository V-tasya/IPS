from datetime import datetime
from uuid import UUID

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import DeviceNotFoundError
from ips.domains.devices.repository import DeviceRepository
from ips.domains.telemetry.models import TelemetryMessage, TelemetryMessageType
from ips.domains.telemetry.repository import TelemetryRepository
from ips.domains.wifi_networks.errors import WifiNetworkNotFoundError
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

log = structlog.get_logger(__name__)


class WifiNetworkService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.networks = WifiNetworkRepository(session)
    self.devices = DeviceRepository(session)
    self.telemetry = TelemetryRepository(session)

  async def list_wifi_networks(self, map_id: UUID | None = None) -> list[WifiNetworkResponse]:
    networks_with_latest = await self.networks.list_with_latest_measurement(map_id=map_id)
    response_list = []
    for network, latest_measurement in networks_with_latest:
      last_measurement_response = None
      if latest_measurement:
        last_measurement_response = WifiMeasurementBriefResponse(
          rssi_dbm=latest_measurement.rssi_dbm,
          measured_at=latest_measurement.measured_at,
        )
      network_response = WifiNetworkResponse(
        id=network.id,
        mac=str(network.mac),
        ssid=network.ssid,
        channel=network.channel,
        last_measurement=last_measurement_response,
        created_at=network.created_at,
        updated_at=network.updated_at,
      )
      response_list.append(network_response)

    return response_list

  async def get_wifi_network(self, network_id: UUID) -> WifiNetworkResponse:
    row = await self.networks.get_with_latest_measurement(network_id)
    if row is None:
      raise WifiNetworkNotFoundError(network_id)

    network, latest_measurement = row

    last_measurement_response = None
    if latest_measurement:
      last_measurement_response = WifiMeasurementBriefResponse(
        rssi_dbm=latest_measurement.rssi_dbm,
        measured_at=latest_measurement.measured_at,
      )

    return WifiNetworkResponse(
      id=network.id,
      mac=str(network.mac),
      ssid=network.ssid,
      channel=network.channel,
      last_measurement=last_measurement_response,
      created_at=network.created_at,
      updated_at=network.updated_at,
    )

  async def list_measurements(
    self, network_id: UUID, limit: int, before: datetime | None = None
  ) -> list[WifiMeasurementResponse]:
    if await self.networks.get(network_id) is None:
      raise WifiNetworkNotFoundError(network_id)
    measurements = await self.networks.list_measurements(network_id, limit, before)
    return [WifiMeasurementResponse.model_validate(item) for item in measurements]

  async def create_wifi_scan(
    self, device_id: UUID, data: WifiNetworkCreate, telemetry_message_id: UUID
  ) -> None:
    if not await self.devices.exists(device_id):
      raise DeviceNotFoundError(device_id)

    for item in data.measurements:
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

      measurement = WifiMeasurement(
        telemetry_message_id=telemetry_message_id,
        wifi_network_id=wifi_net.id,
        measured_at=item.measured_at,
        rssi_dbm=item.rssi_dbm,
      )
      self.session.add(measurement)

  async def record_scans_telemetry(self, mac: str, scans: list[WifiScanMeasurement]) -> None:
    device = await self.devices.find_by_mac(mac)
    if device is None:
      log.debug("device_not_found_for_telemetry", mac=mac)
      return
    if not scans:
      return
    message = TelemetryMessage(
      device_id=device.id,
      type=TelemetryMessageType.UWB_WIFI,
      reported_at=scans[0].measured_at,
    )
    await self.telemetry.add(message)
    await self.session.flush()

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
      await self.create_wifi_scan(
        device_id=device.id, data=scan_data, telemetry_message_id=message.id
      )
    await self.session.commit()
