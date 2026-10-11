from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

MapName = Annotated[str, Field(min_length=1, max_length=100)]
Meters = Annotated[float, Field(gt=0)]


class MapCreate(BaseModel):
  name: MapName
  width_m: Meters
  height_m: Meters


# PATCH: a missing field and `null` both leave the value as it is
class MapUpdate(BaseModel):
  name: MapName | None = None
  width_m: Meters | None = None
  height_m: Meters | None = None


class MapResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID
  name: str
  width_m: float
  height_m: float
  has_image: bool
  created_at: datetime
  updated_at: datetime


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
