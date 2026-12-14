import re
from io import BytesIO
from uuid import UUID

import defusedxml.ElementTree as ET
from PIL import Image
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.repository import DeviceRepository
from ips.domains.maps.errors import (
  MapImageSizeError,
  MapImageTooLargeError,
  MapImageTypeError,
  MapNotFoundError,
  PositioningConfigNotFoundError,
)
from ips.domains.maps.models import (
  Map,
  PositioningConfig,
)
from ips.domains.maps.models import (
  MapHeatmapSettings as MapHeatmapSettingsRecord,
)
from ips.domains.maps.repository import (
  MapHeatmapSettingsRepository,
  MapRepository,
  PositioningConfigRepository,
)
from ips.domains.maps.schemas import (
  MapHeatmapSettingsResponse,
  MapHeatmapSettingsUpdate,
  MapResponse,
  MapUpdate,
  PositioningConfigCreate,
  PositioningConfigResponse,
  PositioningConfigUpdate,
)

MAX_IMAGE_BYTES = 10 * 1024 * 1024
SVG_PIXELS = re.compile(r"(\d+(?:\.\d+)?)(?:px)?")
DEFAULT_HEATMAP_SETTINGS = {
  "opacity": 0.4,
  "intensity": 0.5,
  "radius_m": 3.0,
  "low_color": "red",
  "high_color": "green",
  "scan_point_size": 4,
  "scan_point_color": "slate",
}


class MapService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.maps = MapRepository(session)
    self.heatmap_settings = MapHeatmapSettingsRepository(session)

  async def list_maps(self) -> list[MapResponse]:
    return [MapResponse.model_validate(map_) for map_ in await self.maps.list_all()]

  async def get_map(self, map_id: UUID) -> MapResponse:
    return MapResponse.model_validate(await self.find_map(map_id))

  async def create_map(self, name: str, file_data: bytes) -> MapResponse:
    if len(file_data) > MAX_IMAGE_BYTES:
      raise MapImageTooLargeError()

    media_type = image_media_type(file_data)
    image_width_px, image_height_px = image_dimensions(file_data, media_type)

    map_ = Map(
      name=name,
      image=file_data,
      image_media_type=media_type,
      image_width_px=image_width_px,
      image_height_px=image_height_px,
      meters_per_pixel=None,
    )
    await self.maps.add(map_)
    await self.session.commit()
    return MapResponse.model_validate(map_)

  async def update_map(self, map_id: UUID, data: MapUpdate) -> MapResponse:
    map_ = await self.find_map(map_id)
    if data.name is not None:
      map_.name = data.name

    if data.meters_per_pixel is not None:
      map_.meters_per_pixel = data.meters_per_pixel

    await self.session.commit()
    await self.session.refresh(map_)
    return MapResponse.model_validate(map_)

  async def delete_map(self, map_id: UUID) -> None:
    await self.maps.delete(await self.find_map(map_id))
    await self.session.commit()

  async def set_image(self, map_id: UUID, file_data: bytes) -> MapResponse:
    if len(file_data) > MAX_IMAGE_BYTES:
      raise MapImageTooLargeError()

    media_type = image_media_type(file_data)
    image_width_px, image_height_px = image_dimensions(file_data, media_type)

    map_ = await self.find_map(map_id)

    # Positions on an image of another size point elsewhere, so the anchors leave the map.
    if (map_.image_width_px, map_.image_height_px) != (image_width_px, image_height_px):
      await DeviceRepository(self.session).remove_anchors(map_id)

    map_.image = file_data
    map_.image_media_type = media_type
    map_.image_width_px = image_width_px
    map_.image_height_px = image_height_px
    map_.meters_per_pixel = None

    await self.session.commit()
    await self.session.refresh(map_)
    return MapResponse.model_validate(map_)

  async def get_heatmap_settings(self, map_id: UUID) -> MapHeatmapSettingsResponse:
    await self.find_map(map_id)
    settings = await self.heatmap_settings.get_for_map(map_id)
    if settings is None:
      return MapHeatmapSettingsResponse(map_id=map_id, **DEFAULT_HEATMAP_SETTINGS)
    return MapHeatmapSettingsResponse.model_validate(settings)

  async def set_heatmap_settings(
    self, map_id: UUID, data: MapHeatmapSettingsUpdate
  ) -> MapHeatmapSettingsResponse:
    await self.find_map(map_id)
    settings = await self.heatmap_settings.get_for_map(map_id)
    values = data.model_dump()
    if settings is None:
      settings = MapHeatmapSettingsRecord(map_id=map_id, **values)
      await self.heatmap_settings.add(settings)
    else:
      for field, value in values.items():
        setattr(settings, field, value)
    await self.session.commit()
    return MapHeatmapSettingsResponse.model_validate(settings)

  # The column is deferred, so it has to be loaded on purpose.
  async def get_image(self, map_id: UUID) -> tuple[bytes, str]:
    map_ = await self.find_map(map_id)
    await self.session.refresh(map_, ["image"])
    return map_.image, map_.image_media_type

  async def find_map(self, map_id: UUID) -> Map:
    map_ = await self.maps.get(map_id)
    if map_ is None:
      raise MapNotFoundError(map_id)
    return map_


def image_dimensions(file_data: bytes, media_type: str) -> tuple[int, int]:
  try:
    if media_type == "image/svg+xml":
      width, height = svg_dimensions(file_data)
    else:
      with Image.open(BytesIO(file_data)) as image:
        width, height = image.size
  except Exception as exc:
    raise MapImageSizeError() from exc

  if width <= 0 or height <= 0:
    raise MapImageSizeError()
  return width, height


def svg_dimensions(file_data: bytes) -> tuple[int, int]:
  root = ET.fromstring(file_data)
  width = svg_pixels(root.attrib.get("width"))
  height = svg_pixels(root.attrib.get("height"))
  if width and height:
    return width, height

  _, _, view_width, view_height = root.attrib["viewBox"].replace(",", " ").split()
  return int(float(view_width)), int(float(view_height))


def svg_pixels(length: str | None) -> int | None:
  match = SVG_PIXELS.fullmatch(length.strip()) if length else None
  return int(float(match[1])) if match else None


def image_media_type(data: bytes) -> str:
  if data.startswith(b"\x89PNG\r\n\x1a\n"):
    return "image/png"
  if data.startswith(b"\xff\xd8\xff"):
    return "image/jpeg"
  head = data.lstrip()[:200].lower()
  if head.startswith(b"<svg") or (head.startswith(b"<?xml") and b"<svg" in data[:2048].lower()):
    return "image/svg+xml"
  raise MapImageTypeError()


class PositioningConfigService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.maps = MapRepository(session)
    self.configs = PositioningConfigRepository(session)

  async def list_configs(self, map_id: UUID) -> list[PositioningConfigResponse]:
    await self.find_map(map_id)
    configs = await self.configs.list_for_map(map_id)
    return [PositioningConfigResponse.model_validate(config) for config in configs]

  async def create_config(
    self, map_id: UUID, data: PositioningConfigCreate
  ) -> PositioningConfigResponse:
    await self.find_map(map_id)
    config = PositioningConfig(map_id=map_id, **data.model_dump())
    await self.configs.add(config)
    await self.session.commit()
    return PositioningConfigResponse.model_validate(config)

  async def get_config(self, map_id: UUID, config_id: UUID) -> PositioningConfigResponse:
    config = await self.find_config(map_id, config_id)
    return PositioningConfigResponse.model_validate(config)

  async def update_config(
    self, map_id: UUID, config_id: UUID, data: PositioningConfigUpdate
  ) -> PositioningConfigResponse:
    config = await self.find_config(map_id, config_id)
    for field, value in data.model_dump(exclude_unset=True).items():
      setattr(config, field, value)
    await self.session.commit()
    return PositioningConfigResponse.model_validate(config)

  async def delete_config(self, map_id: UUID, config_id: UUID) -> None:
    config = await self.find_config(map_id, config_id)
    await self.configs.delete(config)
    await self.session.commit()

  async def find_map(self, map_id: UUID) -> Map:
    map_ = await self.maps.get(map_id)
    if map_ is None:
      raise MapNotFoundError(map_id)
    return map_

  async def find_config(self, map_id: UUID, config_id: UUID) -> PositioningConfig:
    await self.find_map(map_id)
    config = await self.configs.get(config_id)
    if config is None or config.map_id != map_id:
      raise PositioningConfigNotFoundError(map_id, config_id)
    return config
