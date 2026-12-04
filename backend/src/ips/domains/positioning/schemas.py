from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class AnchorRangingResponse(BaseModel):
  """One anchor's ranging from the measurement a position was computed from."""

  model_config = ConfigDict(from_attributes=True)

  anchor_device_id: UUID
  distance_m: float
  rssi_dbm: float
  fpp_dbm: float


class TagPositionResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True, json_schema_serialization_defaults_required=True)

  id: UUID
  device_id: UUID
  telemetry_message_id: UUID
  map_id: UUID
  positioning_config_id: UUID | None
  measured_at: datetime
  x_m: float
  y_m: float
  # Anchors the tag ranged at `measured_at`, for debugging. Empty for positions added by hand.
  anchors: list[AnchorRangingResponse] = []
  created_at: datetime
  updated_at: datetime


class UwbMeasurementResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID
  telemetry_message_id: UUID
  anchor_device_id: UUID
  measured_at: datetime
  distance_m: float
  rssi_dbm: float
  fpp_dbm: float
  created_at: datetime
  updated_at: datetime


class UwbMeasurementCreate(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  telemetry_message_id: UUID
  anchor_device_id: UUID
  measured_at: datetime
  distance_m: float
  rssi_dbm: float
  fpp_dbm: float


class UwbRanging(BaseModel):
  anchor_mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  measured_at: datetime
  distance_m: float = Field(..., ge=0)
  rssi_dbm: float = Field(..., ge=-120, le=0)
  fpp_dbm: float = Field(..., ge=-120, le=0)


class ScanMeasurementItem(BaseModel):
  dt: int = Field(..., ge=0)
  scan_type: str
  net_mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ssid: str
  channel: int = Field(..., ge=1, le=13)
  rssi_dbm: float = Field(..., ge=-120, le=0)


class WifiReadingResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  wifi_network_id: UUID
  rssi_dbm: float


class WifiScanDelete(BaseModel):
  """Scans to delete, by the `id` of `WifiScanResponse`."""

  ids: list[UUID] = Field(min_length=1, max_length=5000)


class WifiScanResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID  # telemetry_message_id
  device_id: UUID
  measured_at: datetime
  x_m: float
  y_m: float
  readings: list[WifiReadingResponse]
