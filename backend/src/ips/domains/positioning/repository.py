from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from aiosqlite import IntegrityError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import contains_eager

from ips.domains.positioning.models import TagPosition, UwbMeasurement
from ips.domains.telemetry.models import TelemetryMessage


class PositioningRepository:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session

  async def list_tag_positions(
    self, map_id: UUID, device_id: UUID | None, limit: int, before: datetime | None
  ) -> Sequence[TagPosition]:
    query = (
      select(TagPosition)
      .join(TagPosition.telemetry_message)
      .options(contains_eager(TagPosition.telemetry_message))
      .where(TagPosition.map_id == map_id)
    )
    if device_id is not None:
      query = query.where(TelemetryMessage.device_id == device_id)
    if before is not None:
      query = query.where(TagPosition.measured_at < before)
    query = query.order_by(TagPosition.measured_at.desc(), TagPosition.id.desc()).limit(limit)
    result = await self.session.scalars(query)
    return result.all()

  async def add_tag_position(self, position: TagPosition) -> None:
    self.session.add(position)
    await self.session.flush()

  async def list_uwb_measurements(
    self,
    anchor_device_id: UUID | None,
    telemetry_message_id: UUID | None,
    limit: int,
    before: datetime | None,
  ) -> Sequence[UwbMeasurement]:
    query = select(UwbMeasurement)
    if anchor_device_id is not None:
      query = query.where(UwbMeasurement.anchor_device_id == anchor_device_id)
    if telemetry_message_id is not None:
      query = query.where(UwbMeasurement.telemetry_message_id == telemetry_message_id)
    if before is not None:
      query = query.where(UwbMeasurement.measured_at < before)
    query = query.order_by(UwbMeasurement.measured_at.desc(), UwbMeasurement.id.desc()).limit(limit)
    result = await self.session.scalars(query)
    return result.all()

  async def add(self, uwb: UwbMeasurement) -> None:
    self.session.add(uwb)
    try:
      await self.session.flush()
    except IntegrityError as exc:
      raise exc

  async def delete(self, uwb: UwbMeasurement) -> None:
    await self.session.delete(uwb)
    await self.session.flush()
