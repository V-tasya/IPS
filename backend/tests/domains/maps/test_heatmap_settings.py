from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import UUID, uuid4

import pytest
from pydantic import ValidationError

from ips.db.models import import_models
from ips.domains.maps.errors import MapNotFoundError
from ips.domains.maps.models import Map
from ips.domains.maps.repository import MapHeatmapSettingsRepository, MapRepository
from ips.domains.maps.schemas import MapHeatmapSettingsUpdate
from ips.domains.maps.service import MapService


class StubMapRepository(MapRepository):
  def __init__(self, map_id: UUID) -> None:
    self.map_id = map_id

  async def get(self, map_id: UUID) -> Map | None:
    if map_id != self.map_id:
      return None
    import_models()
    return Map(
      id=map_id,
      name="test-map",
      meters_per_pixel=1.0,
      image_width_px=10,
      image_height_px=10,
      image=b"",
      image_media_type="image/png",
    )


class StubMapHeatmapSettingsRepository(MapHeatmapSettingsRepository):
  def __init__(self, settings=None):
    self.settings = settings

  async def get_for_map(self, map_id):
    if self.settings is not None and self.settings.map_id == map_id:
      return self.settings
    return None

  async def add(self, settings):
    self.settings = settings


def heatmap_settings() -> MapHeatmapSettingsUpdate:
  return MapHeatmapSettingsUpdate(
    opacity=0.7,
    intensity=0.9,
    radius_m=5,
    low_color="blue",
    high_color="orange",
    scan_point_size=8,
    scan_point_color="violet",
  )


@pytest.mark.asyncio
async def test_get_heatmap_settings_returns_defaults_for_map_without_saved_settings() -> None:
  map_id = uuid4()
  service = MapService(AsyncMock())
  service.maps = StubMapRepository(map_id)
  service.heatmap_settings = StubMapHeatmapSettingsRepository()

  settings = await service.get_heatmap_settings(map_id)

  assert settings.map_id == map_id
  assert settings.opacity == 0.4
  assert settings.radius_m == 3
  assert settings.low_color == "red"


@pytest.mark.asyncio
async def test_put_heatmap_settings_saves_values_under_the_requested_map() -> None:
  map_id = uuid4()
  session = AsyncMock()
  service = MapService(session)
  repository = StubMapHeatmapSettingsRepository()
  service.maps = StubMapRepository(map_id)
  service.heatmap_settings = repository

  settings = await service.set_heatmap_settings(map_id, heatmap_settings())

  assert settings.map_id == map_id
  assert settings.intensity == 0.9
  assert settings.scan_point_color == "violet"
  assert repository.settings is not None
  assert repository.settings.map_id == map_id
  session.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_put_heatmap_settings_replaces_an_existing_map_settings_record() -> None:
  map_id = uuid4()
  session = AsyncMock()
  service = MapService(session)
  existing = SimpleNamespace(
    map_id=map_id,
    opacity=0.1,
    intensity=0.2,
    radius_m=2,
    low_color="red",
    high_color="green",
    scan_point_size=4,
    scan_point_color="slate",
  )
  repository = StubMapHeatmapSettingsRepository(existing)
  service.maps = StubMapRepository(map_id)
  service.heatmap_settings = repository

  settings = await service.set_heatmap_settings(map_id, heatmap_settings())

  assert settings.opacity == 0.7
  assert settings.radius_m == 5
  assert existing.scan_point_size == 8
  session.commit.assert_awaited_once()


@pytest.mark.asyncio
async def test_heatmap_settings_reject_a_missing_map() -> None:
  service = MapService(AsyncMock())
  service.maps = StubMapRepository(uuid4())

  with pytest.raises(MapNotFoundError):
    await service.get_heatmap_settings(uuid4())


def test_heatmap_settings_reject_out_of_range_values_and_unknown_colors() -> None:
  with pytest.raises(ValidationError):
    MapHeatmapSettingsUpdate(
      opacity=1.1,
      intensity=0.5,
      radius_m=3,
      low_color="red",
      high_color="green",
      scan_point_size=4,
      scan_point_color="slate",
    )

  with pytest.raises(ValidationError):
    MapHeatmapSettingsUpdate.model_validate(
      {
        "opacity": 0.4,
        "intensity": 0.5,
        "radius_m": 3,
        "low_color": "transparent",
        "high_color": "green",
        "scan_point_size": 4,
        "scan_point_color": "slate",
      }
    )
