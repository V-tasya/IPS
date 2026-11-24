from typing import Literal

from pydantic import BaseModel, Field, field_validator


def normalize_mac(v: str) -> str:
  cleaned = v.replace(":", "").replace("-", "").upper()
  if not (len(cleaned) == 12 and all(c in "0123456789ABCDEF" for c in cleaned)):
    raise ValueError("Invalid MAC address format")
  return cleaned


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


class ScanSchema(BaseModel):
  dt: int = Field(..., ge=0)
  type: Literal["wifi", "ble"]
  net: list[NetworkScanItemSchema]


class UwbAnchorSchema(MacModelMixin):
  mac: str
  dist: float = Field(..., ge=0)
  rssi: float = Field(..., ge=-120, le=0)
  fpp: float = Field(..., ge=-120, le=0)


class UwbMeasurementSchema(BaseModel):
  dt: int = Field(..., ge=0)
  anc: list[UwbAnchorSchema]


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
  scans: list[NetworkScanItemSchema]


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
  anc: list[UwbAnchorSchema]


# scan command (ScanCmdMessage in the AsyncAPI document): an empty object
class ScanCommand(BaseModel):
  pass
