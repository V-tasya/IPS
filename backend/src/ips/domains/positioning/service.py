from datetime import UTC, datetime
from uuid import UUID

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import DeviceNoneError
from ips.domains.devices.repository import DeviceRepository
from ips.domains.maps.errors import MapNotFoundError, PositioningConfigNotFoundError
from ips.domains.maps.repository import MapRepository, PositioningConfigRepository
from ips.domains.positioning.messages import UwbMessage, uwb_topic
from ips.domains.positioning.models import TagPosition, UwbMeasurement
from ips.domains.positioning.repository import PositioningRepository
from ips.domains.positioning.schemas import (
  ScanMeasurementItem,
  TagPositionResponse,
  UwbMeasurementCreate,
  UwbMeasurementResponse,
  UwbRanging,
  WifiReadingResponse,
  WifiScanResponse,
)
from ips.domains.telemetry.errors import TelemetryMessageNotFoundError
from ips.domains.telemetry.models import TelemetryMessage, TelemetryMessageType
from ips.domains.telemetry.repository import TelemetryRepository
from ips.domains.wifi_networks.repository import WifiNetworkRepository
from ips.domains.wifi_networks.schemas import WifiMeasurementCreate, WifiNetworkCreate
from ips.domains.wifi_networks.service import WifiNetworkService
from ips.realtime.ws.hub import WebSocketHub

log = structlog.get_logger(__name__)


class PositioningService:
  # MQTT ingestion creates the service without a hub, so it publishes nothing.
  def __init__(self, session: AsyncSession, hub: WebSocketHub | None = None) -> None:
    self.session = session
    self.hub = hub
    self.positions = PositioningRepository(session)
    self.maps = MapRepository(session)
    self.configs = PositioningConfigRepository(session)
    self.devices = DeviceRepository(session)
    self.networks = WifiNetworkRepository(session)
    self.telemetry = TelemetryRepository(session)
    self.wifi_service = WifiNetworkService(session)

  async def get_latest_tag_positions(self, map_id: UUID) -> list[TagPositionResponse]:
    if await self.maps.get(map_id) is None:
      raise MapNotFoundError(map_id)
    positions = await self.positions.get_latest_for_map(map_id)
    return [TagPositionResponse.model_validate(position) for position in positions]

  async def get_tag_positions_history(
    self,
    map_id: UUID,
    device_id: UUID | None,
    limit: int,
    since: datetime | None,
    before: datetime | None,
  ) -> list[TagPositionResponse]:
    if await self.maps.get(map_id) is None:
      raise MapNotFoundError(map_id)
    positions = await self.positions.get_tag_positions_history(
      map_id, device_id, limit, since, before
    )
    return [TagPositionResponse.model_validate(position) for position in positions]

  async def get_wifi_scans(
    self, map_id: UUID, limit: int, since: datetime | None, before: datetime | None
  ) -> list[WifiScanResponse]:
    if await self.maps.get(map_id) is None:
      raise MapNotFoundError(map_id)
    positions = await self.positions.get_wifi_scans(map_id, limit, since, before)
    return [
      WifiScanResponse(
        id=position.telemetry_message_id,
        device_id=position.device_id,
        measured_at=position.measured_at,
        x_m=position.x_m,
        y_m=position.y_m,
        readings=[
          WifiReadingResponse(wifi_network_id=reading.wifi_network_id, rssi_dbm=reading.rssi_dbm)
          for reading in position.telemetry_message.wifi_measurements
        ],
      )
      for position in positions
    ]

  async def record_tag_position(
    self,
    telemetry_message_id: UUID,
    map_id: UUID,
    positioning_config_id: UUID,
    measured_at: datetime,
    x_m: float,
    y_m: float,
  ) -> TagPositionResponse:
    if await self.maps.get(map_id) is None:
      raise MapNotFoundError(map_id)
    config = await self.configs.get(positioning_config_id)
    if config is None or config.map_id != map_id:
      raise PositioningConfigNotFoundError(map_id, positioning_config_id)
    telemetry_message = await self.telemetry.get(telemetry_message_id)
    if telemetry_message is None:
      raise TelemetryMessageNotFoundError(telemetry_message_id)

    position = TagPosition(
      telemetry_message=telemetry_message,
      device_id=telemetry_message.device_id,
      map_id=map_id,
      positioning_config_id=positioning_config_id,
      measured_at=measured_at,
      x_m=x_m,
      y_m=y_m,
    )
    await self.positions.add_tag_position(position)
    await self.session.commit()

    response = TagPositionResponse.model_validate(position)
    if self.hub is not None:
      self.hub.publish(uwb_topic(map_id), UwbMessage(position=response))
    return response

  async def create_uwb_scan_telemetry(self, data: UwbMeasurementCreate) -> UwbMeasurementResponse:

    base_ts = data.measured_at

    uwb_measurement = UwbMeasurement(
      telemetry_message_id=data.telemetry_message_id,
      anchor_device_id=data.anchor_device_id,
      distance_m=data.distance_m,
      measured_at=base_ts,
      rssi_dbm=data.rssi_dbm,
      fpp_dbm=data.fpp_dbm,
    )
    await self.positions.add(uwb_measurement)

    return UwbMeasurementResponse.model_validate(uwb_measurement)

  async def record_uwb_ranging(
    self, mac: str, reported_at: datetime, measurements: list[UwbRanging]
  ) -> None:

    device = await self.devices.find_by_mac(mac)
    if device is None:
      log.debug("device_not_found_for_telemetry", mac=mac)
      return

    message = TelemetryMessage(
      device_id=device.id,
      type=TelemetryMessageType.UWB,
      reported_at=reported_at,
    )
    await self.telemetry.add(message)
    await self.session.flush()

    for measurement in measurements:
      anchor_device = await self.devices.find_by_mac(measurement.anchor_mac)
      if anchor_device is None:
        log.debug("anchor_device_not_found", anchor_mac=measurement.anchor_mac)
        continue

      uwb_data = UwbMeasurementCreate(
        telemetry_message_id=message.id,
        anchor_device_id=anchor_device.id,
        measured_at=measurement.measured_at,
        distance_m=measurement.distance_m,
        rssi_dbm=measurement.rssi_dbm,
        fpp_dbm=measurement.fpp_dbm,
      )

      await self.create_uwb_scan_telemetry(data=uwb_data)
    await self.session.commit()

  async def record_uwb_scans(
    self,
    mac: str,
    base_ts: datetime,
    uwb_measurements: list[UwbRanging],
    scan_measurements: list[ScanMeasurementItem],
  ) -> None:

    device = await self.devices.find_by_mac(mac)
    if device is None:
      log.debug("device_not_found_for_telemetry", mac=mac)
      return

    message = TelemetryMessage(
      device_id=device.id,
      type=TelemetryMessageType.UWB_WIFI,
      reported_at=base_ts,
    )
    await self.telemetry.add(message)
    await self.session.flush()

    for measurement in uwb_measurements:
      anchor_device = await self.devices.find_by_mac(measurement.anchor_mac)
      if anchor_device is None:
        log.debug("anchor_device_not_found", anchor_mac=measurement.anchor_mac)
        continue

      uwb_data = UwbMeasurementCreate(
        telemetry_message_id=message.id,
        anchor_device_id=anchor_device.id,
        measured_at=measurement.measured_at,
        distance_m=measurement.distance_m,
        rssi_dbm=measurement.rssi_dbm,
        fpp_dbm=measurement.fpp_dbm,
      )
      await self.create_uwb_scan_telemetry(data=uwb_data)
    for item in scan_measurements:
      if item.scan_type.lower() == "wifi":
        measured_at = datetime.fromtimestamp(
          (int(base_ts.timestamp() * 1000) + item.dt) / 1000, tz=UTC
        )
        scan_data = WifiNetworkCreate(
          mac=item.net_mac,
          ssid=item.ssid,
          channel=item.channel,
          measurements=[
            WifiMeasurementCreate(
              measured_at=measured_at,
              rssi_dbm=item.rssi_dbm,
            )
          ],
        )
        await self.wifi_service.create_wifi_scan(
          device_id=device.id, data=scan_data, telemetry_message_id=message.id
        )
    await self.session.commit()

  async def record_uwb_realtime(
    self, mac: str, reported_at: datetime, measurements: list[UwbRanging]
  ) -> None:
    device = await self.devices.find_by_mac(mac)
    if device is None:
      log.debug("device_not_found_for_telemetry", mac=mac)
      return
    message = TelemetryMessage(
      device_id=device.id,
      type=TelemetryMessageType.UWB,
      reported_at=reported_at,
    )
    await self.telemetry.add(message)
    await self.session.flush()

    for measurement in measurements:
      anchor_device = await self.devices.find_by_mac(measurement.anchor_mac)
      if anchor_device is None:
        log.debug("anchor_device_not_found", anchor_mac=measurement.anchor_mac)
        continue

      uwb_data = UwbMeasurementCreate(
        telemetry_message_id=message.id,
        anchor_device_id=anchor_device.id,
        measured_at=measurement.measured_at,
        distance_m=measurement.distance_m,
        rssi_dbm=measurement.rssi_dbm,
        fpp_dbm=measurement.fpp_dbm,
      )
      await self.create_uwb_scan_telemetry(data=uwb_data)
