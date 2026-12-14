from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, computed_field, field_validator

MapName = Annotated[str, Field(min_length=1, max_length=100)]


class PatchBody(BaseModel):
  @field_validator("*", mode="before")
  @classmethod
  def reject_null(cls, value: object) -> object:
    if value is None:
      raise ValueError("Must not be null")
    return value


class MapUpdate(PatchBody):
  name: str | None = Field(default=None, min_length=1, max_length=100)
  meters_per_pixel: float | None = Field(default=None, gt=0)


class MapResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID
  name: str
  image_width_px: int
  image_height_px: int
  meters_per_pixel: float | None = None
  created_at: datetime
  updated_at: datetime

  @computed_field
  @property
  def width_m(self) -> float | None:
    if self.meters_per_pixel is None:
      return None
    return self.image_width_px * self.meters_per_pixel

  @computed_field
  @property
  def height_m(self) -> float | None:
    if self.meters_per_pixel is None:
      return None
    return self.image_height_px * self.meters_per_pixel


class PositioningConfigCreate(BaseModel):
  name: MapName
  parameters: dict[str, object]


class PositioningConfigUpdate(PatchBody):
  name: MapName | None = None
  parameters: dict[str, object] | None = None


class PositioningConfigResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID
  map_id: UUID
  name: str
  parameters: dict[str, object]
  created_at: datetime
  updated_at: datetime


MapColor = Literal["blue", "violet", "green", "orange", "red", "slate"]


class MapHeatmapSettingsUpdate(BaseModel):
  """Visualization settings saved for one map."""

  opacity: float = Field(ge=0, le=1)
  intensity: float = Field(ge=0, le=1)
  radius_m: float = Field(ge=1, le=15)
  low_color: MapColor
  high_color: MapColor
  scan_point_size: int = Field(ge=2, le=72)
  scan_point_color: MapColor


class MapHeatmapSettingsResponse(MapHeatmapSettingsUpdate):
  model_config = ConfigDict(from_attributes=True)

  map_id: UUID
