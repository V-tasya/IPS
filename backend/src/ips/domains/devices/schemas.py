from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from ips.domains.devices.models import DeviceType
from ips.domains.telemetry.models import DeviceStatus

Coordinate = Annotated[float, Field(ge=0)]
Height = Annotated[float, Field(ge=0, le=20)]


# Meters from the top-left corner of the map. Both must fit within its width and height.
class AnchorPlacementUpsert(BaseModel):
  map_id: UUID
  x_m: Coordinate
  y_m: Coordinate
  z_m: Height | None = Field(
    None,
    description=(
      "Height above the floor in meters. Omitted keeps the current height, 0 m for a new placement."
    ),
  )


class AnchorPlacementResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  map_id: UUID
  x_m: float
  y_m: float
  z_m: float
  updated_at: datetime


class DeviceStatusResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  status: DeviceStatus
  battery_level: int | None
  reported_at: datetime


class DeviceResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID
  mac: str
  name: str
  type: DeviceType
  height_m: float = Field(
    description="Height of a tag above the floor in meters. An anchor's is `placement.z_m`."
  )
  placement: AnchorPlacementResponse | None
  state: DeviceStatusResponse | None
  last_seen_at: datetime | None
  created_at: datetime


class TagHeightUpdate(BaseModel):
  """The height of a tag above the floor in meters."""

  height_m: Height


class AnchorHeightUpdate(BaseModel):
  """The height above the floor in meters for every anchor placed on a map."""

  z_m: Height
