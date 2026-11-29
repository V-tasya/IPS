from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import (
  AnchorPlacementNotFoundError,
  DeviceNotFoundError,
  NotAnAnchorError,
  PlacementOutOfBoundsError,
  TagHeightNotATagError,
)
from ips.domains.devices.models import (
  DEFAULT_ANCHOR_HEIGHT_M,
  AnchorPlacement,
  Device,
  DeviceType,
)
from ips.domains.devices.repository import DeviceRepository
from ips.domains.devices.schemas import (
  AnchorPlacementResponse,
  AnchorPlacementUpsert,
  DevicePin,
  DeviceResponse,
  DeviceStatusResponse,
  TagHeightUpdate,
)
from ips.domains.maps.errors import MapHasNoScaleError, MapNotFoundError
from ips.domains.maps.repository import MapRepository
from ips.domains.telemetry.models import DeviceState


class DeviceService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.devices = DeviceRepository(session)
    self.maps = MapRepository(session)

  async def list_devices(
    self, device_type: DeviceType | None = None, map_id: UUID | None = None
  ) -> list[DeviceResponse]:
    devices = await self.devices.list_devices_with_details(device_type, map_id)
    return [device_response(*details) for details in devices]

  async def get_device(self, device_id: UUID) -> DeviceResponse:
    details = await self.devices.get_device_with_details(device_id)
    if details is None:
      raise DeviceNotFoundError(device_id)
    return device_response(*details)

  async def set_placement(
    self, device_id: UUID, map_id: UUID, data: AnchorPlacementUpsert
  ) -> AnchorPlacementResponse:
    device = await self.find_device(device_id)
    if device.type != DeviceType.ANCHOR:
      raise NotAnAnchorError(device_id)
    map_ = await self.maps.get(map_id)
    if map_ is None:
      raise MapNotFoundError(map_id)
    if map_.meters_per_pixel is None:
      raise MapHasNoScaleError()

    map_width_m = map_.image_width_px * map_.meters_per_pixel
    map_height_m = map_.image_height_px * map_.meters_per_pixel

    if data.x_m < 0 or data.y_m < 0 or data.x_m > map_width_m or data.y_m > map_height_m:
      raise PlacementOutOfBoundsError(map_id, data.x_m, data.y_m)

    values = data.model_dump(exclude_none=True)
    placement = placement_on(device, map_id)
    if placement is None:
      placement = AnchorPlacement(map_id=map_id, **{"z_m": DEFAULT_ANCHOR_HEIGHT_M, **values})
      device.placements.append(placement)
    else:
      for field, value in values.items():
        setattr(placement, field, value)
    # Placing an anchor on a map also pins it there.
    device.pinned_map_id = map_id
    await self.session.commit()
    return AnchorPlacementResponse.model_validate(placement)

  async def set_tag_height(self, device_id: UUID, data: TagHeightUpdate) -> DeviceResponse:
    device = await self.find_device(device_id)
    if device.type != DeviceType.TAG:
      raise TagHeightNotATagError(device_id)
    device.height_m = data.height_m
    await self.session.commit()
    return await self.get_device(device_id)

  async def delete_placement(self, device_id: UUID, map_id: UUID) -> None:
    device = await self.find_device(device_id)
    placement = placement_on(device, map_id)
    if placement is None:
      raise AnchorPlacementNotFoundError(device_id)
    device.placements.remove(placement)
    if device.pinned_map_id == map_id:
      device.pinned_map_id = None
    await self.session.commit()

  async def pin(self, device_id: UUID, data: DevicePin) -> DeviceResponse:
    device = await self.find_device(device_id)
    if await self.maps.get(data.map_id) is None:
      raise MapNotFoundError(data.map_id)
    if device.type == DeviceType.ANCHOR and placement_on(device, data.map_id) is None:
      raise AnchorPlacementNotFoundError(device_id)
    device.pinned_map_id = data.map_id
    await self.session.commit()
    return await self.get_device(device_id)

  async def unpin(self, device_id: UUID) -> DeviceResponse:
    device = await self.find_device(device_id)
    pinned = device.pinned_placement
    if pinned is not None:
      device.placements.remove(pinned)
    device.pinned_map_id = None
    await self.session.commit()
    return await self.get_device(device_id)

  async def delete_device(self, device_id: UUID) -> None:
    device = await self.find_device(device_id)
    await self.devices.delete(device)
    await self.session.commit()

  async def find_device(self, device_id: UUID) -> Device:
    device = await self.devices.get(device_id)
    if device is None:
      raise DeviceNotFoundError(device_id)
    return device

  async def get_or_create_by_mac(self, mac: str, device_type: DeviceType) -> Device:
    device = await self.devices.find_by_mac(mac)
    if device:
      return device

    await self.devices.lock_numbering()
    # Another message may have created it while this one waited for the lock.
    device = await self.devices.find_by_mac(mac)
    if device:
      return device

    next_number = await self.devices.get_next_number(device_type)

    prefix = "A" if device_type == DeviceType.ANCHOR else "T"
    device_name = f"{prefix}{next_number}"

    device = Device(
      mac=mac,
      name=device_name,
      type=device_type,
      number=next_number,
      placements=[],
    )

    await self.devices.add(device)
    await self.session.flush()
    return device


def device_response(
  device: Device, last_seen_at: datetime | None, state: DeviceState | None
) -> DeviceResponse:
  return DeviceResponse(
    id=device.id,
    mac=str(device.mac),
    name=device.name,
    type=device.type,
    height_m=device.height_m,
    pinned_map_id=device.pinned_map_id,
    placement=AnchorPlacementResponse.model_validate(device.pinned_placement)
    if device.pinned_placement
    else None,
    placements=[AnchorPlacementResponse.model_validate(item) for item in device.placements],
    state=DeviceStatusResponse(
      status=state.status,
      battery_level=state.battery_level,
      reported_at=state.telemetry_message.reported_at,
    )
    if state
    else None,
    last_seen_at=last_seen_at,
    created_at=device.created_at,
  )


def placement_on(device: Device, map_id: UUID) -> AnchorPlacement | None:
  return next((placement for placement in device.placements if placement.map_id == map_id), None)
