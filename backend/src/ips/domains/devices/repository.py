from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ips.domains.devices.errors import DeviceMacTakenError
from ips.domains.devices.models import AnchorPlacement, Device, DeviceType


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
