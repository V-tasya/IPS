from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import DeviceNoneError, DeviceNotFoundError
from ips.domains.devices.repository import DeviceRepository
from ips.domains.maps.errors import MapNotFoundError, PositioningConfigNotFoundError
from ips.domains.maps.repository import MapRepository, PositioningConfigRepository
from ips.domains.positioning.messages import UwbMessage, uwb_topic
from ips.domains.positioning.models import TagPosition, UwbMeasurement
from ips.domains.positioning.repository import PositioningRepository
from ips.domains.positioning.schemas import (
  TagPositionResponse,
  UwbMeasurementCreate,
  UwbMeasurementResponse,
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

  async def create_uwb_scan_telemetry(
    self, device_id: UUID, data: UwbMeasurementCreate
  ) -> UwbMeasurementResponse:
    if not await self.devices.exists(device_id):
      raise DeviceNotFoundError(device_id)

    base_ts = data.measured_at

    message = TelemetryMessage(
      device_id=device_id,
      type=TelemetryMessageType.UWB,
      reported_at=base_ts,
    )
    await self.telemetry.add(message)
    await self.session.commit()

    uwb_measurement = UwbMeasurement(
      telemetry_message_id=message.id,
      anchor_device_id=device_id,
      distance=data.distance_m,
      measured_at=base_ts,
      rssi=data.rssi_dbm,
      fpp=data.fpp_dbm,
    )
    await self.positions.add(uwb_measurement)
    await self.session.commit()
    return UwbMeasurementResponse.model_validate(uwb_measurement)

  async def _process_uwb_telemetry(self, mac: str, base_ts: int, uwb_blocks: list) -> None:

    device = await self.devices.find_by_mac(mac)
    if device is None:
      raise DeviceNoneError(mac)

    for block in uwb_blocks:
      measured_at = datetime.fromtimestamp((base_ts + block.dt) / 1000, tz=UTC)

      for anchor in block.anc:
        anchor_device = await self.devices.find_by_mac(anchor.mac)
        if anchor_device is None:
          continue

        uwb_data = UwbMeasurementCreate(
          anchor_device_id=anchor_device.id,
          measured_at=measured_at,
          distance_m=anchor.dist,
          rssi_dbm=anchor.rssi,
          fpp_dbm=anchor.fpp,
        )

        await self.create_uwb_scan_telemetry(device_id=device.id, data=uwb_data)

  async def _process_uwb_scans(
    self, mac: str, base_ts: int, uwb_blocks: list, scans_blocks: list
  ) -> None:

    device = await self.devices.find_by_mac(mac)
    if device is None:
      raise DeviceNoneError(mac)
    for uwb_block in uwb_blocks:
      measured_at = datetime.fromtimestamp((base_ts + uwb_block.dt) / 1000, tz=UTC)

      for anchor in uwb_block.anc:
        anchor_device = await self.devices.find_by_mac(anchor.mac)
        if anchor_device is None:
          continue

        uwb_data = UwbMeasurementCreate(
          anchor_device_id=anchor_device.id,
          measured_at=measured_at,
          distance_m=anchor.dist,
          rssi_dbm=anchor.rssi,
          fpp_dbm=anchor.fpp,
        )
        await self.create_uwb_scan_telemetry(device_id=device.id, data=uwb_data)
    for scan_group in scans_blocks:
      measured_at = datetime.fromtimestamp((base_ts + scan_group.dt) / 1000, tz=UTC)

      if scan_group.type == "wifi":
        for item in scan_group.net:
          scan_data = WifiNetworkCreate(
            mac=item.mac,
            ssid=item.ssid,
            channel=item.channel,
            measurements=[
              WifiMeasurementCreate(
                measured_at=measured_at,
                rssi_dbm=item.rssi,
              )
            ],
          )
          await self.wifi_service.create_wifi_scan(device_id=device.id, data=scan_data)

  async def _process_uwb_realtime(self, mac: str, base_ts: int, anc_blocks: list) -> None:
    device = await self.devices.find_by_mac(mac)
    if device is None:
      raise DeviceNoneError(mac)
    measured_at = datetime.fromtimestamp(base_ts / 1000, tz=UTC)
    for anchor in anc_blocks:
      anchor_device = await self.devices.find_by_mac(anchor.mac)
      if anchor_device is None:
        continue

      uwb_data = UwbMeasurementCreate(
        anchor_device_id=anchor_device.id,
        measured_at=measured_at,
        distance_m=anchor.dist,
        rssi_dbm=anchor.rssi,
        fpp_dbm=anchor.fpp,
      )
      await self.create_uwb_scan_telemetry(device_id=device.id, data=uwb_data)
