from collections.abc import Callable
from typing import Annotated, Any, Literal

from pydantic import (
  BaseModel,
  BeforeValidator,
  Field,
  TypeAdapter,
  ValidationError,
  ValidationInfo,
  field_validator,
)

# Key in the validation context under which lenient lists record the items they dropped.
SKIPPED_ITEMS = "skipped_items"


def normalize_mac(v: str) -> str:
  cleaned = v.replace(":", "").replace("-", "").upper()
  if not (len(cleaned) == 12 and all(c in "0123456789ABCDEF" for c in cleaned)):
    raise ValueError("Invalid MAC address format")
  return cleaned


def keep_valid_items(item_type: type[BaseModel]) -> Callable[[Any, ValidationInfo], Any]:
  """Drops invalid list items so that one bad reading does not reject the whole payload.

  Fails only when every item is invalid. Dropped items are listed in the validation context under
  `SKIPPED_ITEMS` when the caller passes a context.
  """
  adapter = TypeAdapter(item_type)

  def validate(value: Any, info: ValidationInfo) -> Any:
    if not isinstance(value, list) or not value:
      return value
    valid: list[BaseModel] = []
    errors: list[str] = []
    for index, item in enumerate(value):
      try:
        valid.append(adapter.validate_python(item))
      except ValidationError as e:
        first = e.errors()[0]
        location = ".".join(str(part) for part in first["loc"])
        errors.append(f"{info.field_name}[{index}].{location}: {first['msg']}")
    if not valid:
      raise ValueError(f"No valid items: {'; '.join(errors)}")
    if errors and isinstance(info.context, dict):
      info.context.setdefault(SKIPPED_ITEMS, []).extend(errors)
    return valid

  return validate


class MacModelMixin(BaseModel):
  @field_validator("mac", mode="before", check_fields=False)
  @classmethod
  def validate_mac(cls, v: str) -> str:
    if isinstance(v, str):
      return normalize_mac(v)
    return v


# service-telemetry-schema
class ServiceTelemetry(MacModelMixin):
  mac: str
  ts: int = Field(..., ge=0)
  type: Literal["tag", "anchor"]
  bat: int | None = Field(None, ge=0, le=100)
  st: Literal["active", "inactive", "error"]


class NetworkScanItemSchema(MacModelMixin):
  mac: str
  ssid: str
  channel: int = Field(..., ge=1, le=13)
  rssi: float = Field(..., ge=-120, le=0)


NetworkScanItems = Annotated[
  list[NetworkScanItemSchema], BeforeValidator(keep_valid_items(NetworkScanItemSchema))
]


class ScanSchema(BaseModel):
  dt: int = Field(..., ge=0)
  type: Literal["wifi", "ble"]
  net: NetworkScanItems


class UwbAnchorSchema(MacModelMixin):
  mac: str
  dist: float = Field(..., ge=0)
  rssi: float = Field(..., ge=-120, le=0)
  fpp: float = Field(..., ge=-120, le=0)


UwbAnchors = Annotated[list[UwbAnchorSchema], BeforeValidator(keep_valid_items(UwbAnchorSchema))]


class UwbMeasurementSchema(BaseModel):
  dt: int = Field(..., ge=0)
  anc: UwbAnchors


# uwb-scan-snapshot-telemetry
class UwbScanSnapshotTelemetry(MacModelMixin):
  mac: str
  ts: int = Field(..., ge=0)
  uwb: list[UwbMeasurementSchema]
  scans: list[ScanSchema]


# scan-snapshot-telemetry
class ScanSnapshotTelemetry(MacModelMixin):
  mac: str
  ts: int = Field(..., ge=0)
  scans: NetworkScanItems


class ScanConfigNet(MacModelMixin):
  mac: str
  ssid: str
  channel: int = Field(..., ge=1, le=13)


# scan-config
class ScanConfig(BaseModel):
  net: list[ScanConfigNet]


# uwb-snapshot-telemetry
class UwbSnapshotTelemetry(MacModelMixin):
  mac: str
  ts: int = Field(..., ge=0)
  uwb: list[UwbMeasurementSchema]


# uwb-realtime-telemetry
class UwbRealtimeTelemetry(MacModelMixin):
  mac: str
  ts: int = Field(..., ge=0)
  anc: UwbAnchors


# scan command (ScanCmdMessage in the AsyncAPI document): an empty object
class ScanCommand(BaseModel):
  pass
