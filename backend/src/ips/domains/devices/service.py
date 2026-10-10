from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import (
  AnchorPlacementNotFoundError,
  DeviceNotFoundError,
  NotAnAnchorError,
  PlacementOutOfBoundsError,
)
from ips.domains.devices.models import AnchorPlacement, Device, DeviceType
from ips.domains.devices.repository import DeviceRepository
from ips.domains.devices.schemas import (
  AnchorPlacementResponse,
  AnchorPlacementUpsert,
  DeviceCreate,
  DeviceResponse,
  DeviceUpdate,
)
from ips.domains.maps.errors import MapNotFoundError
from ips.domains.maps.repository import MapRepository


class DeviceService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.devices = DeviceRepository(session)
    self.maps = MapRepository(session)

  async def list_devices(
    self, device_type: DeviceType | None = None, map_id: UUID | None = None
  ) -> list[DeviceResponse]:
    devices = await self.devices.list_all(device_type, map_id)
    return [DeviceResponse.model_validate(device) for device in devices]

  async def get_device(self, device_id: UUID) -> DeviceResponse:
    return DeviceResponse.model_validate(await self.find_device(device_id))

  async def create_device(self, data: DeviceCreate) -> DeviceResponse:
    # placement=None up front, so building the response does not try to load it.
    device = Device(**data.model_dump(), placement=None)
    await self.devices.add(device)
    await self.session.commit()
    return DeviceResponse.model_validate(device)

  async def update_device(self, device_id: UUID, data: DeviceUpdate) -> DeviceResponse:
    device = await self.find_device(device_id)
    for field, value in data.model_dump(exclude_unset=True).items():
      setattr(device, field, value)
    await self.session.commit()
    return DeviceResponse.model_validate(device)

  async def delete_device(self, device_id: UUID) -> None:
    await self.devices.delete(await self.find_device(device_id))
    await self.session.commit()

  async def set_placement(
    self, device_id: UUID, data: AnchorPlacementUpsert
  ) -> AnchorPlacementResponse:
    device = await self.find_device(device_id)
    if device.type != DeviceType.ANCHOR:
      raise NotAnAnchorError(device_id)
    map_ = await self.maps.get(data.map_id)
    if map_ is None:
      raise MapNotFoundError(data.map_id)
    if data.x_m > map_.width_m or data.y_m > map_.height_m:
      raise PlacementOutOfBoundsError(data.map_id, data.x_m, data.y_m)

    # Updated in place: a new row would be inserted before the old one is deleted and clash on
    # the unique device_id.
    placement = device.placement
    if placement is None:
      placement = AnchorPlacement(**data.model_dump())
      device.placement = placement
    else:
      for field, value in data.model_dump().items():
        setattr(placement, field, value)
    await self.session.commit()
    return AnchorPlacementResponse.model_validate(placement)

  async def delete_placement(self, device_id: UUID) -> None:
    device = await self.find_device(device_id)
    if device.placement is None:
      raise AnchorPlacementNotFoundError(device_id)
    device.placement = None
    await self.session.commit()

  async def find_device(self, device_id: UUID) -> Device:
    device = await self.devices.get(device_id)
    if device is None:
      raise DeviceNotFoundError(device_id)
    return device
