from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class TagPositionResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID
  device_id: UUID
  telemetry_message_id: UUID
  map_id: UUID
  positioning_config_id: UUID
  measured_at: datetime
  x_m: float
  y_m: float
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

  anchor_device_id: UUID
  measured_at: datetime
  distance_m: float
  rssi_dbm: float
  fpp_dbm: float


class WifiReadingResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  wifi_network_id: UUID
  rssi_dbm: float


class WifiScanResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID  # telemetry_message_id
  device_id: UUID
  measured_at: datetime
  x_m: float
  y_m: float
  readings: list[WifiReadingResponse]
