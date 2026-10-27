from io import BytesIO
from uuid import UUID

import defusedxml.ElementTree as ET
from PIL import Image
from pydantic import AwareDatetime
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.maps.errors import (
  MapImageSizeError,
  MapImageTooLargeError,
  MapImageTypeError,
  MapNotFoundError,
  PositioningConfigNotFoundError,
)
from ips.domains.maps.models import Map, PositioningConfig
from ips.domains.maps.repository import MapRepository, PositioningConfigRepository
from ips.domains.maps.schemas import (
  MapResponse,
  MapUpdate,
  PositioningConfigCreate,
  PositioningConfigResponse,
  PositioningConfigUpdate,
  WifiReadingResponse,
  WifiScanResponse,
)
from ips.domains.positioning.schemas import TagPositionResponse

MAX_IMAGE_BYTES = 10 * 1024 * 1024


class MapService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.maps = MapRepository(session)

  def _get_image_dimensions(self, file_data: bytes, media_type: str) -> tuple[int, int]:
    image_width_px = None
    image_height_px = None

    try:
      if media_type in ("image/png", "image/jpeg"):
        with Image.open(BytesIO(file_data)) as img:
          image_width_px, image_height_px = img.size
      elif media_type == "image/svg+xml":
        root = ET.fromstring(file_data)
        width_attr = root.attrib.get("width")
        height_attr = root.attrib.get("height")
        if width_attr and height_attr:
          image_width_px = int(float(width_attr.replace("px", "")))
          image_height_px = int(float(height_attr.replace("px", "")))
        else:
          view_box = root.attrib.get("viewBox")
          if view_box:
            _, _, w, h = map(float, view_box.split())
            image_width_px, image_height_px = int(w), int(h)

      if not image_width_px or not image_height_px:
        raise MapImageSizeError()

    except Exception as exc:
      raise MapImageSizeError() from exc

    return image_width_px, image_height_px

  async def list_maps(self) -> list[MapResponse]:
    return [MapResponse.model_validate(map_) for map_ in await self.maps.list_all()]

  async def get_map(self, map_id: UUID) -> MapResponse:
    return MapResponse.model_validate(await self.find_map(map_id))

  async def create_map(self, name: str, file_data: bytes, content_type: str) -> MapResponse:
    if len(file_data) > MAX_IMAGE_BYTES:
      raise MapImageTooLargeError()

    media_type = image_media_type(file_data)
    image_width_px, image_height_px = self._get_image_dimensions(file_data, media_type)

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

  async def set_image(self, map_id: UUID, file_data: bytes, content_type: str) -> MapResponse:
    if len(file_data) > MAX_IMAGE_BYTES:
      raise MapImageTooLargeError()

    media_type = image_media_type(file_data)
    image_width_px, image_height_px = self._get_image_dimensions(file_data, media_type)

    map_ = await self.find_map(map_id)

    map_.image = file_data
    map_.image_media_type = media_type
    map_.image_width_px = image_width_px
    map_.image_height_px = image_height_px
    map_.meters_per_pixel = None

    await self.session.commit()
    await self.session.refresh(map_)
    return MapResponse.model_validate(map_)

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

  async def get_latest_tag_positions(self, map_id: UUID) -> list[TagPositionResponse]:
    await self.find_map(map_id)
    positions = await self.maps.get_latest_for_map(map_id)

    return [TagPositionResponse.model_validate(p) for p in positions]

  async def get_tag_positions_history(
    self,
    map_id: UUID,
    device_id: UUID | None = None,
    limit: int = 100,
    since: AwareDatetime | None = None,
    before: AwareDatetime | None = None,
  ) -> list[TagPositionResponse]:

    await self.find_map(map_id)
    positions = await self.maps.get_tag_positions_history(
      map_id=map_id,
      device_id=device_id,
      limit=limit,
      since=since,
      before=before,
    )

    return [TagPositionResponse.model_validate(p) for p in positions]

  async def get_wifi_scans(
    self,
    map_id: UUID,
    since: AwareDatetime | None = None,
    before: AwareDatetime | None = None,
    limit: int = 1000,
  ) -> list[WifiScanResponse]:

    await self.find_map(map_id)

    tag_positions = await self.maps.get_wifi_scans(
      map_id=map_id,
      since=since,
      before=before,
      limit=limit,
    )

    scans = []
    for tp in tag_positions:
      measurements = tp.telemetry_message.wifi_measurements if tp.telemetry_message else []

      readings = [
        WifiReadingResponse(wifi_network_id=m.wifi_network_id, rssi_dbm=m.rssi_dbm)
        for m in measurements
      ]

      scans.append(
        WifiScanResponse(
          id=tp.telemetry_message_id,
          device_id=tp.device_id,
          measured_at=tp.measured_at,
          x_m=tp.x_m,
          y_m=tp.y_m,
          readings=readings,
        )
      )

    return scans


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
    for field, value in data.model_dump(exclude_unset=True, exclude_none=True).items():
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
