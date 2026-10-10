from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class ServiceTelemetrySchema(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  type: Literal["tag", "anchor"]
  st: Literal["active", "inactive", "error"]
  bat: Optional[int] = Field(None, ge=0, le=100)


class UwbAnchorSchema(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  dist: float = Field(..., ge=0)
  rssi: float = Field(..., ge=-120, le=0)
  fpp: float = Field(..., ge=-120, le=0)


class UwbMeasurementSchema(BaseModel):
  dt: int = Field(..., ge=0)
  anc: List[UwbAnchorSchema]


class UwbTelemetrySchema(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  uwb: List[UwbMeasurementSchema]


class NetworkScanItemSchema(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ssid: str
  rssi: float = Field(..., ge=-120, le=0)


class ScanSchema(BaseModel):
  dt: int = Field(..., ge=0)
  type: Literal["wifi", "ble"]
  net: List[NetworkScanItemSchema]


class UwbScanTelemetrySchema(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ts: int
  uwb: List[UwbMeasurementSchema]
  scans: List[ScanSchema]
