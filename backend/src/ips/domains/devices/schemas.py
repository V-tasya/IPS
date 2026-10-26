from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from ips.domains.devices.models import DeviceType
from ips.domains.telemetry.models import DeviceStatus


def normalize_mac(mac: str) -> str:
  return mac.lower().replace("-", ":")


# Accepts "AA:BB:CC:DD:EE:FF" and "aa-bb-cc-dd-ee-ff", keeps the form Postgres returns.
MacAddress = Annotated[
  str,
  Field(pattern=r"^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$", examples=["aa:bb:cc:dd:ee:ff"]),
  AfterValidator(normalize_mac),
]
DeviceName = Annotated[str, Field(min_length=1, max_length=100)]
Coordinate = Annotated[float, Field(ge=0)]


class DeviceCreate(BaseModel):
  mac: MacAddress
  name: DeviceName | None = None
  type: DeviceType


# PATCH: a missing field stays as it is, `null` clears the name.
class DeviceUpdate(BaseModel):
  name: DeviceName | None = None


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


class DeviceStateResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  status: DeviceStatus
  battery_level: int | None
  reported_at: datetime


class DeviceResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID
  mac: str
  name: str | None
  type: DeviceType
  placement: AnchorPlacementResponse | None
  state: DeviceStateResponse | None
  last_seen_at: datetime | None
  created_at: datetime
