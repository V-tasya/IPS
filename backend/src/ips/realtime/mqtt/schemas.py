from typing import Literal

from pydantic import BaseModel, Field


# service-telemetry-schema
class ServiceTelemetry(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  type: Literal["tag", "anchor"]
  bat: int | None = Field(None, ge=0, le=100)
  st: Literal["active", "inactive", "error"]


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


# uwb-scan-snapshot-telemetry
class UwbScanSnapshotTelemetry(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  uwb: list[UwbMeasurementSchema]
  scans: list[ScanSchema]


# scan-snapshot-telemetry
class ScanSnapshotTelemetry(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  scans: list[NetworkScanItemSchema]


class ScanConfigNet(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ssid: str
  channel: int = Field(..., ge=1, le=13)


# scan-config
class ScanConfig(BaseModel):
  net: list[ScanConfigNet]


# uwb-snapshot-telemetry
class UwbSnapshotTelemetry(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  uwb: list[UwbMeasurementSchema]


# uwb-realtime-telemetry
class UwbRealtimeTelemetry(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  anc: list[UwbAnchorSchema]
