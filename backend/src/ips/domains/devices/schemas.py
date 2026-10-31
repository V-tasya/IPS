from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from ips.domains.devices.models import DeviceType
from ips.domains.telemetry.models import DeviceStatus

Coordinate = Annotated[float, Field(ge=0)]


# Meters from the top-left corner of the map. Both must fit within its width and height.
class AnchorPlacementUpsert(BaseModel):
  map_id: UUID
  x_m: Coordinate
  y_m: Coordinate


class AnchorPlacementResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  map_id: UUID
  x_m: float
  y_m: float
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
  placement: AnchorPlacementResponse | None
  state: DeviceStatusResponse | None
  last_seen_at: datetime | None
  created_at: datetime
