from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import DeviceNotFoundError
from ips.domains.devices.repository import DeviceRepository
from ips.domains.maps.errors import MapNotFoundError
from ips.domains.maps.repository import MapRepository
from ips.domains.positioning.repository import PositioningRepository
from ips.domains.positioning.schemas import TagPositionResponse, UwbMeasurementResponse


class PositioningService:
  def __init__(self, session: AsyncSession) -> None:
    self.positions = PositioningRepository(session)
    self.maps = MapRepository(session)
    self.devices = DeviceRepository(session)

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
