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
  DeviceStatusResponse,
)
from ips.domains.maps.errors import MapHasNoScaleError, MapNotFoundError
from ips.domains.maps.repository import MapRepository


class DeviceService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.devices = DeviceRepository(session)
    self.maps = MapRepository(session)

  async def list_devices(
    self, device_type: DeviceType | None = None, map_id: UUID | None = None
  ) -> list[DeviceResponse]:

    devices_data = await self.devices.list_devices_with_details(
      device_type=device_type, map_id=map_id
    )

    devices_response = []
    for device, last_seen_at, device_state in devices_data:
      state_response = None
      if device_state and device_state.telemetry_message:
        state_response = DeviceStatusResponse(
          status=device_state.status,
          battery_level=device_state.battery_level,
          reported_at=device_state.telemetry_message.reported_at,
        )
      placement_response = None
      if device.placement:
        placement_response = AnchorPlacementResponse.model_validate(device.placement)

      devices_response.append(
        DeviceResponse(
          id=device.id,
          mac=str(device.mac),
          name=device.name,
          type=device.type,
          placement=placement_response,
          state=state_response,
          last_seen_at=last_seen_at,
          created_at=device.created_at,
        )
      )

    return devices_response

  async def get_device(self, device_id: UUID) -> DeviceResponse:
    device_data = await self.devices.get_device_with_details(device_id)

    if not device_data:
      raise DeviceNotFoundError(device_id)
    device, last_seen_at, device_state = device_data

    state_response = None
    if device_state and device_state.telemetry_message:
      state_response = DeviceStatusResponse(
        status=device_state.status,
        battery_level=device_state.battery_level,
        reported_at=device_state.telemetry_message.reported_at,
      )

    placement_response = None
    if device.placement:
      placement_response = AnchorPlacementResponse.model_validate(device.placement)

    return DeviceResponse(
      id=device.id,
      mac=str(device.mac),
      name=device.name,
      type=device.type,
      placement=placement_response,
      state=state_response,
      last_seen_at=last_seen_at,
      created_at=device.created_at,
    )

  async def register_device(self, data: DeviceCreate) -> DeviceResponse:
    # placement=None up front, so building the response does not try to load it.
    device = Device(**data.model_dump(), placement=None)
    await self.devices.add(device)
    await self.session.commit()
    return DeviceResponse.model_validate(device)

  async def set_placement(
    self, device_id: UUID, data: AnchorPlacementUpsert
  ) -> AnchorPlacementResponse:

    device = await self.find_device(device_id)
    if device.type != DeviceType.ANCHOR:
      raise NotAnAnchorError(device_id)
    map_ = await self.maps.get(data.map_id)
    if map_ is None:
      raise MapNotFoundError(data.map_id)
    if map_.meters_per_pixel is None:
      raise MapHasNoScaleError()  # fix error

    map_width_m = map_.image_width_px * map_.meters_per_pixel
    map_height_m = map_.image_height_px * map_.meters_per_pixel

    if data.x_m < 0 or data.y_m < 0 or data.x_m > map_width_m or data.y_m > map_height_m:
      raise PlacementOutOfBoundsError(data.map_id, data.x_m, data.y_m)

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

  async def get_or_create_by_mac(self, mac: str, device_type: DeviceType) -> Device:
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
    )

    await self.devices.add(device)
    await self.session.flush()
    return device
