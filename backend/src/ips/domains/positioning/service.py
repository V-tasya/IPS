from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import DeviceNotFoundError
from ips.domains.devices.repository import DeviceRepository
from ips.domains.maps.errors import MapNotFoundError
from ips.domains.maps.repository import MapRepository
from ips.domains.positioning.models import UwbMeasurement
from ips.domains.positioning.repository import PositioningRepository
from ips.domains.positioning.schemas import (
  TagPositionResponse,
  UwbMeasurementCreate,
  UwbMeasurementResponse,
)
from ips.domains.telemetry.models import TelemetryMessage, TelemetryMessageType
from ips.domains.telemetry.repository import TelemetryRepository
from ips.domains.wifi_networks.repository import WifiNetworkRepository


class PositioningService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.positions = PositioningRepository(session)
    self.maps = MapRepository(session)
    self.devices = DeviceRepository(session)
    self.networks = WifiNetworkRepository(session)
    self.telemetry = TelemetryRepository(session)

  async def list_tag_positions(
    self,
    map_id: UUID,
    device_id: UUID | None,
    limit: int,
    before: datetime | None,
  ) -> list[TagPositionResponse]:
    if await self.maps.get(map_id) is None:
      raise MapNotFoundError(map_id)
    if device_id is not None and not await self.devices.exists(device_id):
      raise DeviceNotFoundError(device_id)
    positions = await self.positions.list_tag_positions(map_id, device_id, limit, before)
    return [TagPositionResponse.model_validate(position) for position in positions]

  async def list_uwb_measurements(
    self,
    anchor_device_id: UUID | None,
    telemetry_message_id: UUID | None,
    limit: int,
    before: datetime | None,
  ) -> list[UwbMeasurementResponse]:
    if anchor_device_id is not None and not await self.devices.exists(anchor_device_id):
      raise DeviceNotFoundError(anchor_device_id)
    measurements = await self.positions.list_uwb_measurements(
      anchor_device_id, telemetry_message_id, limit, before
    )
    return [UwbMeasurementResponse.model_validate(item) for item in measurements]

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
