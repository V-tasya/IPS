from datetime import datetime
from uuid import UUID

from sqlalchemy import Select, delete, func, select, true, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased, selectinload

from ips.domains.devices.errors import DeviceMacTakenError
from ips.domains.devices.models import AnchorPlacement, Device, DeviceType
from ips.domains.telemetry.models import DeviceState, TelemetryMessage, TelemetryMessageType

DeviceDetails = tuple[Device, datetime | None, DeviceState | None]

# Any app-wide constant works: Postgres advisory locks are only keys.
DEVICE_NUMBERING_LOCK = 196_001


def device_details_query() -> Select:
  last_seen_at = (
    select(TelemetryMessage.reported_at)
    .where(TelemetryMessage.device_id == Device.id)
    .order_by(TelemetryMessage.reported_at.desc())
    .limit(1)
    .correlate(Device)
    .scalar_subquery()
    .label("last_seen_at")
  )
  latest_state = aliased(
    DeviceState,
    select(DeviceState)
    .join(TelemetryMessage, DeviceState.telemetry_message_id == TelemetryMessage.id)
    .where(
      TelemetryMessage.device_id == Device.id,
      TelemetryMessage.type == TelemetryMessageType.SERVICE,
    )
    .order_by(TelemetryMessage.reported_at.desc())
    .limit(1)
    .correlate(Device)
    .lateral(),
  )
  return (
    select(Device, last_seen_at, latest_state)
    .outerjoin(latest_state, true())
    .options(selectinload(Device.placements), selectinload(latest_state.telemetry_message))
  )


class DeviceRepository:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session

  async def get(self, device_id: UUID) -> Device | None:
    return await self.session.get(Device, device_id, options=[selectinload(Device.placements)])

  async def exists(self, device_id: UUID) -> bool:
    found = await self.session.scalar(select(Device.id).where(Device.id == device_id))
    return found is not None

  # (type, number) is also unique, but lock_numbering keeps numbers from clashing, so a conflict
  # here is the MAC.
  async def add(self, device: Device) -> None:
    self.session.add(device)
    try:
      await self.session.flush()
    except IntegrityError as exc:
      raise DeviceMacTakenError(device.mac) from exc

  # Its placement and telemetry go with it (ON DELETE CASCADE).
  async def delete(self, device: Device) -> None:
    await self.session.delete(device)
    await self.session.flush()

  # Unpinned anchors leave the map, their positions on it included.
  async def remove_anchors(self, map_id: UUID) -> None:
    await self.session.execute(delete(AnchorPlacement).where(AnchorPlacement.map_id == map_id))
    await self.session.execute(
      update(Device)
      .where(Device.pinned_map_id == map_id, Device.type == DeviceType.ANCHOR)
      .values(pinned_map_id=None)
    )

  async def find_by_mac(self, mac: str) -> Device | None:
    query = select(Device).where(Device.mac == mac).options(selectinload(Device.placements))
    return await self.session.scalar(query)

  async def list_devices_with_details(
    self, device_type: DeviceType | None = None, map_id: UUID | None = None
  ) -> list[DeviceDetails]:
    query = device_details_query().order_by(Device.type, Device.number)
    if device_type is not None:
      query = query.where(Device.type == device_type)
    if map_id is not None:
      query = query.where(Device.pinned_map_id == map_id)
    result = await self.session.execute(query)
    return list(result.tuples().all())

  async def get_device_with_details(self, device_id: UUID) -> DeviceDetails | None:
    result = await self.session.execute(device_details_query().where(Device.id == device_id))
    return result.tuples().first()

  # Held until the transaction ends. MQTT messages are handled concurrently, so the first
  # messages of two new devices would otherwise both read the same next number.
  async def lock_numbering(self) -> None:
    await self.session.execute(select(func.pg_advisory_xact_lock(DEVICE_NUMBERING_LOCK)))

  async def get_next_number(self, device_type: DeviceType) -> int:
    stmt = select(func.coalesce(func.max(Device.number), 0)).where(Device.type == device_type)
    result = await self.session.execute(stmt)
    max_num = result.scalar_one()
    return max_num + 1
