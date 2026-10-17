from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ips.domains.telemetry.models import TelemetryMessage, TelemetryMessageType


class TelemetryRepository:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session

  async def get(self, telemetry_message_id: UUID) -> TelemetryMessage | None:
    return await self.session.get(TelemetryMessage, telemetry_message_id)

  # Newest first. `before` pages back: pass the `reported_at` of the last message received.
  async def list_for_device(
    self,
    device_id: UUID,
    message_type: TelemetryMessageType | None,
    limit: int,
    before: datetime | None = None,
  ) -> Sequence[TelemetryMessage]:
    query = (
      select(TelemetryMessage)
      .options(selectinload(TelemetryMessage.state))
      .where(TelemetryMessage.device_id == device_id)
    )
    if message_type is not None:
      query = query.where(TelemetryMessage.type == message_type)
    if before is not None:
      query = query.where(TelemetryMessage.reported_at < before)
    query = query.order_by(TelemetryMessage.reported_at.desc()).limit(limit)
    result = await self.session.scalars(query)
    return result.all()

  async def add(self, message: TelemetryMessage) -> None:
    self.session.add(message)
    try:
      await self.session.flush()
    except IntegrityError as exc:
      raise exc

  async def delete(self, message: TelemetryMessage) -> None:
    await self.session.delete(message)
    await self.session.flush()
