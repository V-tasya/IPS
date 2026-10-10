from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.maps.errors import MapNotFoundError
from ips.domains.maps.models import Map
from ips.domains.maps.repository import MapRepository
from ips.domains.maps.schemas import MapCreate, MapResponse, MapUpdate


class MapService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.maps = MapRepository(session)

  async def list_maps(self) -> list[MapResponse]:
    return [MapResponse.model_validate(map_) for map_ in await self.maps.list_all()]

  async def get_map(self, map_id: UUID) -> MapResponse:
    return MapResponse.model_validate(await self.find_map(map_id))

  async def create_map(self, data: MapCreate) -> MapResponse:
    map_ = Map(**data.model_dump())
    await self.maps.add(map_)
    await self.session.commit()
    return MapResponse.model_validate(map_)

  async def update_map(self, map_id: UUID, data: MapUpdate) -> MapResponse:
    map_ = await self.find_map(map_id)
    for field, value in data.model_dump(exclude_unset=True, exclude_none=True).items():
      setattr(map_, field, value)
    await self.session.commit()
    return MapResponse.model_validate(map_)

  async def delete_map(self, map_id: UUID) -> None:
    await self.maps.delete(await self.find_map(map_id))
    await self.session.commit()

  async def find_map(self, map_id: UUID) -> Map:
    map_ = await self.maps.get(map_id)
    if map_ is None:
      raise MapNotFoundError(map_id)
    return map_
