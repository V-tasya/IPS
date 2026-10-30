from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, computed_field, model_validator

MapName = Annotated[str, Field(min_length=1, max_length=100)]
Meters = Annotated[float, Field(gt=0)]


class MapUpdate(BaseModel):
  name: str | None = Field(default=None, min_length=1, max_length=100)
  meters_per_pixel: float | None = Field(default=None, gt=0)

  @model_validator(mode="before")
  @classmethod
  def reject_explicit_nulls(cls, values: dict) -> dict:
    if isinstance(values, dict):
      for field in ["name", "meters_per_pixel"]:
        if field in values and values[field] is None:
          raise ValueError(f"Pole '{field}' nie może być null")
    return values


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


class PositioningConfigUpdate(BaseModel):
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


class WifiReadingResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  wifi_network_id: UUID
  rssi_dbm: float


class WifiScanResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID  # telemetry_message_id
  device_id: UUID
  measured_at: datetime
  x_m: float
  y_m: float
  readings: list[WifiReadingResponse]
