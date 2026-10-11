from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.maps.models import Map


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
