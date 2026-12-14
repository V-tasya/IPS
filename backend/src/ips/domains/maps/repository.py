from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.maps.models import Map, MapHeatmapSettings, PositioningConfig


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


class MapHeatmapSettingsRepository:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session

  async def get_for_map(self, map_id: UUID) -> MapHeatmapSettings | None:
    result = await self.session.scalars(
      select(MapHeatmapSettings).where(MapHeatmapSettings.map_id == map_id)
    )
    return result.one_or_none()

  async def add(self, settings: MapHeatmapSettings) -> None:
    self.session.add(settings)
    await self.session.flush()
