from typing import Literal

from pydantic import BaseModel, Field

# service json schema


class ServiceTelemetrySchema(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  type: Literal["tag", "anchor"]
  bat: int | None = Field(None, ge=0, le=100)
  st: Literal["active", "inactive", "error"]


# uwb-scan schema


class NetworkScanItemSchema(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ssid: str
  channel: int = Field(..., ge=1, le=13)
  rssi: float = Field(..., ge=-120, le=0)


class ScanSchema(BaseModel):
  dt: int = Field(..., ge=0)
  type: Literal["wifi", "ble"]
  net: list[NetworkScanItemSchema]


class UwbAnchorSchema(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  dist: float = Field(..., ge=0)
  rssi: float = Field(..., ge=-120, le=0)
  fpp: float = Field(..., ge=-120, le=0)


class UwbMeasurementSchema(BaseModel):
  dt: int = Field(..., ge=0)
  anc: list[UwbAnchorSchema]


class UwbScanTelemetrySchema(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  uwb: list[UwbMeasurementSchema]
  scans: list[ScanSchema]


# scan snapshot schema


class ScanSnapshotSchema(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  scans: list[NetworkScanItemSchema]


# scan-config schema


class ScanConfigNet(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ssid: str
  channel: int = Field(..., ge=1, le=13)


class ScanConfigSchema(BaseModel):
  net: list[ScanConfigNet]


# uwb-snapshot.telemetry schema


class UwbAnchorSnapshotSchema(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  uwb: list[UwbMeasurementSchema]


# uwb realtime schema


class UwbRealtimeSchema(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  anc: list[UwbAnchorSchema]
