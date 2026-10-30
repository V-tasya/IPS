from collections.abc import Sequence
from uuid import UUID

from pydantic import AwareDatetime
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ips.domains.devices.errors import DeviceMacTakenError
from ips.domains.devices.models import AnchorPlacement, Device, DeviceType
from ips.domains.telemetry.models import DeviceState, TelemetryMessage, TelemetryMessageType


class DeviceRepository:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session

  async def list_all(
    self, device_type: DeviceType | None = None, map_id: UUID | None = None
  ) -> Sequence[Device]:
    query = select(Device).options(selectinload(Device.placement)).order_by(Device.created_at)
    if device_type is not None:
      query = query.where(Device.type == device_type)
    if map_id is not None:
      query = query.join(Device.placement).where(AnchorPlacement.map_id == map_id)
    result = await self.session.scalars(query)
    return result.all()

  async def get(self, device_id: UUID) -> Device | None:
    return await self.session.get(Device, device_id, options=[selectinload(Device.placement)])

  async def exists(self, device_id: UUID) -> bool:
    found = await self.session.scalar(select(Device.id).where(Device.id == device_id))
    return found is not None

  # MAC is the only unique column besides the generated id.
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

  async def find_by_mac(self, mac: str) -> Device | None:
    query = select(Device).where(Device.mac == mac).options(selectinload(Device.placement))
    return await self.session.scalar(query)

  async def list_devices_with_details(
    self, device_type: DeviceType | None = None, map_id: UUID | None = None
  ) -> list[tuple[Device, AwareDatetime | None, DeviceState | None]]:

    latest_reported_at_subq = (
      select(TelemetryMessage.reported_at)
      .where(TelemetryMessage.device_id == Device.id)
      .order_by(TelemetryMessage.reported_at.desc())
      .limit(1)
      .correlate(Device)
      .scalar_subquery()
      .label("last_seen_at")
    )

    stmt = select(Device, latest_reported_at_subq).options(selectinload(Device.placement))

    if device_type:
      stmt = stmt.where(Device.type == device_type)

    if map_id:
      stmt = stmt.join(Device.placement).where(AnchorPlacement.map_id == map_id)

    stmt = stmt.order_by(Device.type, Device.number)

    result = await self.session.execute(stmt)
    rows = result.all()

    devices_with_data = []
    for device, last_seen_at in rows:
      state_stmt = (
        select(DeviceState)
        .options(selectinload(DeviceState.telemetry_message))
        .join(TelemetryMessage, DeviceState.telemetry_message_id == TelemetryMessage.id)
        .where(
          TelemetryMessage.device_id == device.id,
          TelemetryMessage.type == TelemetryMessageType.SERVICE,
        )
        .order_by(TelemetryMessage.reported_at.desc())
        .limit(1)
      )
      state_result = await self.session.execute(state_stmt)
      device_state = state_result.scalar_one_or_none()

      devices_with_data.append((device, last_seen_at, device_state))

    return devices_with_data

  async def get_device_with_details(
    self, device_id: UUID
  ) -> tuple[Device, AwareDatetime | None, DeviceState | None] | None:

    latest_reported_at_subq = (
      select(TelemetryMessage.reported_at)
      .where(TelemetryMessage.device_id == Device.id)
      .order_by(TelemetryMessage.reported_at.desc())
      .limit(1)
      .correlate(Device)
      .scalar_subquery()
      .label("last_seen_at")
    )

    stmt = (
      select(Device, latest_reported_at_subq)
      .options(selectinload(Device.placement))
      .where(Device.id == device_id)
    )

    result = await self.session.execute(stmt)
    row = result.first()
    if not row:
      return None

    device, last_seen_at = row

    state_stmt = (
      select(DeviceState)
      .options(selectinload(DeviceState.telemetry_message))
      .join(TelemetryMessage, DeviceState.telemetry_message_id == TelemetryMessage.id)
      .where(
        TelemetryMessage.device_id == device.id,
        TelemetryMessage.type == TelemetryMessageType.SERVICE,
      )
      .order_by(TelemetryMessage.reported_at.desc())
      .limit(1)
    )
    state_result = await self.session.execute(state_stmt)
    device_state = state_result.scalar_one_or_none()

    return device, last_seen_at, device_state

  async def get_next_number(self, device_type: DeviceType) -> int:
    stmt = select(func.coalesce(func.max(Device.number), 0)).where(Device.type == device_type)
    result = await self.session.execute(stmt)
    max_num = result.scalar_one()
    return max_num + 1
