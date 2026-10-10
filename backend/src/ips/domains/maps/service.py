from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.maps.errors import (
  MapImageNotFoundError,
  MapImageTooLargeError,
  MapImageTypeError,
  MapNotFoundError,
)
from ips.domains.maps.models import Map
from ips.domains.maps.repository import MapRepository
from ips.domains.maps.schemas import MapCreate, MapResponse, MapUpdate

MAX_IMAGE_BYTES = 50 * 1024 * 1024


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

  async def set_image(self, map_id: UUID, data: bytes) -> MapResponse:
    if len(data) > MAX_IMAGE_BYTES:
      raise MapImageTooLargeError()
    media_type = image_media_type(data)
    map_ = await self.find_map(map_id)
    map_.image = data
    map_.image_media_type = media_type
    await self.session.commit()
    return MapResponse.model_validate(map_)

  async def clear_image(self, map_id: UUID) -> MapResponse:
    map_ = await self.find_map(map_id)
    map_.image = None
    map_.image_media_type = None
    await self.session.commit()
    return MapResponse.model_validate(map_)

  # The column is deferred, so it has to be loaded on purpose.
  async def get_image(self, map_id: UUID) -> tuple[bytes, str]:
    map_ = await self.find_map(map_id)
    await self.session.refresh(map_, ["image"])
    if map_.image is None or map_.image_media_type is None:
      raise MapImageNotFoundError(map_id)
    return map_.image, map_.image_media_type

  async def find_map(self, map_id: UUID) -> Map:
    map_ = await self.maps.get(map_id)
    if map_ is None:
      raise MapNotFoundError(map_id)
    return map_


def image_media_type(data: bytes) -> str:
  if data.startswith(b"\x89PNG\r\n\x1a\n"):
    return "image/png"
  if data.startswith(b"\xff\xd8\xff"):
    return "image/jpeg"
  head = data.lstrip()[:200].lower()
  if head.startswith(b"<svg") or (head.startswith(b"<?xml") and b"<svg" in data[:2048].lower()):
    return "image/svg+xml"
  raise MapImageTypeError()
