from collections.abc import Sequence
from uuid import UUID

from pydantic import AwareDatetime
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from ips.domains.maps.models import Map, PositioningConfig
from ips.domains.positioning.models import TagPosition
from ips.domains.telemetry.models import TelemetryMessage
from ips.domains.wifi_networks.models import WifiMeasurement


class MapRepository:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session

  async def list_all(self) -> Sequence[Map]:
    result = await self.session.scalars(select(Map).order_by(Map.name))
    return result.all()

  async def get(self, map_id: UUID) -> Map | None:
    return await self.session.get(Map, map_id)

  async def add(self, map_: Map) -> None:
    self.session.add(map_)
    await self.session.flush()

  # Anchor placements on this map go with it (ON DELETE CASCADE).
  async def delete(self, map_: Map) -> None:
    await self.session.delete(map_)
    await self.session.flush()

  async def get_latest_for_map(self, map_id: UUID) -> Sequence[TagPosition]:
    stmt = (
      select(TagPosition)
      .where(TagPosition.map_id == map_id)
      .order_by(TagPosition.device_id, TagPosition.measured_at.desc())
      .distinct(TagPosition.device_id)
    )
    result = await self.session.scalars(stmt)
    return result.all()

  async def get_tag_positions_history(
    self,
    map_id: UUID,
    device_id: UUID | None = None,
    limit: int = 100,
    since: AwareDatetime | None = None,
    before: AwareDatetime | None = None,
  ) -> Sequence[TagPosition]:
    stmt = (
      select(TagPosition)
      .join(TelemetryMessage, TagPosition.telemetry_message_id == TelemetryMessage.id)
      .where(TagPosition.map_id == map_id)
    )

    if device_id:
      stmt = stmt.where(TelemetryMessage.device_id == device_id)

    if since:
      stmt = stmt.where(TagPosition.measured_at >= since)

    if before:
      stmt = stmt.where(TagPosition.measured_at < before)

    stmt = stmt.order_by(TagPosition.measured_at.desc()).limit(limit)

    result = await self.session.scalars(stmt)
    return result.all()

  async def get_wifi_scans(
    self,
    map_id: UUID,
    since: AwareDatetime | None = None,
    before: AwareDatetime | None = None,
    limit: int = 1000,
  ) -> Sequence[TagPosition]:
    wifi_exists_subq = (
      select(WifiMeasurement.id)
      .where(WifiMeasurement.telemetry_message_id == TagPosition.telemetry_message_id)
      .correlate(TagPosition)
      .exists()
    )

    stmt = (
      select(TagPosition)
      .options(
        selectinload(TagPosition.telemetry_message).selectinload(TelemetryMessage.wifi_measurements)
      )
      .where(TagPosition.map_id == map_id)
      .where(wifi_exists_subq)
    )

    if since:
      stmt = stmt.where(TagPosition.measured_at >= since)
    if before:
      stmt = stmt.where(TagPosition.measured_at < before)

    stmt = stmt.order_by(TagPosition.measured_at.desc()).limit(limit)

    result = await self.session.execute(stmt)
    return result.scalars().all()


class PositioningConfigRepository:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session

  async def list_for_map(self, map_id: UUID) -> Sequence[PositioningConfig]:
    result = await self.session.scalars(
      select(PositioningConfig)
      .where(PositioningConfig.map_id == map_id)
      .order_by(PositioningConfig.created_at, PositioningConfig.name)
    )
    return result.all()

  async def get(self, config_id: UUID) -> PositioningConfig | None:
    return await self.session.get(PositioningConfig, config_id)

  async def add(self, config: PositioningConfig) -> None:
    self.session.add(config)
    await self.session.flush()

  async def delete(self, config: PositioningConfig) -> None:
    await self.session.delete(config)
    await self.session.flush()
