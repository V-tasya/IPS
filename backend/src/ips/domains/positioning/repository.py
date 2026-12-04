from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ips.domains.positioning.models import TagPosition, UwbMeasurement
from ips.domains.telemetry.models import TelemetryMessage
from ips.domains.wifi_networks.models import WifiMeasurement


def with_uwb_measurements():
  return selectinload(TagPosition.telemetry_message).selectinload(TelemetryMessage.uwb_measurements)


class PositioningRepository:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session

  async def get_latest_for_map(self, map_id: UUID) -> Sequence[TagPosition]:
    query = (
      select(TagPosition)
      .options(with_uwb_measurements())
      .where(TagPosition.map_id == map_id)
      .order_by(TagPosition.device_id, TagPosition.measured_at.desc())
      .distinct(TagPosition.device_id)
    )
    result = await self.session.scalars(query)
    return result.all()

  async def get_tag_positions_history(
    self,
    map_id: UUID,
    device_id: UUID | None,
    limit: int,
    since: datetime | None,
    before: datetime | None,
  ) -> Sequence[TagPosition]:
    query = select(TagPosition).options(with_uwb_measurements()).where(TagPosition.map_id == map_id)
    if device_id is not None:
      query = query.where(TagPosition.device_id == device_id)
    if since is not None:
      query = query.where(TagPosition.measured_at >= since)
    if before is not None:
      query = query.where(TagPosition.measured_at < before)
    query = query.order_by(TagPosition.measured_at.desc(), TagPosition.id.desc()).limit(limit)
    result = await self.session.scalars(query)
    return result.all()

  async def get_wifi_scans(
    self, map_id: UUID, limit: int, since: datetime | None, before: datetime | None
  ) -> Sequence[TagPosition]:
    has_wifi = (
      select(WifiMeasurement.id)
      .where(WifiMeasurement.telemetry_message_id == TagPosition.telemetry_message_id)
      .correlate(TagPosition)
      .exists()
    )
    query = (
      select(TagPosition)
      .options(
        selectinload(TagPosition.telemetry_message).selectinload(TelemetryMessage.wifi_measurements)
      )
      .where(TagPosition.map_id == map_id, has_wifi)
    )
    if since is not None:
      query = query.where(TagPosition.measured_at >= since)
    if before is not None:
      query = query.where(TagPosition.measured_at < before)
    query = query.order_by(TagPosition.measured_at.desc(), TagPosition.id.desc()).limit(limit)
    result = await self.session.scalars(query)
    return result.all()

  # The tag positions stay, so the scans are gone from the heatmaps of every map.
  async def delete_wifi_scans(self, map_id: UUID, ids: list[UUID]) -> None:
    on_map = select(TagPosition.telemetry_message_id).where(
      TagPosition.map_id == map_id, TagPosition.telemetry_message_id.in_(ids)
    )
    await self.session.execute(
      delete(WifiMeasurement).where(WifiMeasurement.telemetry_message_id.in_(on_map))
    )

  async def add_tag_position(self, position: TagPosition) -> None:
    self.session.add(position)
    await self.session.flush()

  async def add(self, uwb: UwbMeasurement) -> None:
    self.session.add(uwb)
    await self.session.flush()

  async def delete(self, uwb: UwbMeasurement) -> None:
    await self.session.delete(uwb)
    await self.session.flush()
