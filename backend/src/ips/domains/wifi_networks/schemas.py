from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

WifiChannel = Annotated[int, Field(ge=1, le=13)]


class WifiScanMeasurement(BaseModel):
  mac: str = Field(..., pattern="^[0-9A-F]{12}$")
  ssid: str
  channel: int = Field(..., ge=1, le=13)
  measured_at: datetime
  rssi_dbm: float = Field(..., ge=-120, le=0)


class WifiMeasurementCreate(BaseModel):
  telemetry_message_id: UUID | None = None
  wifi_network_id: UUID | None = None
  measured_at: datetime
  rssi_dbm: float


class WifiNetworkCreate(BaseModel):
  mac: str
  ssid: str | None = None
  channel: WifiChannel
  measurements: list[WifiMeasurementCreate]


class WifiMeasurementBriefResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  rssi_dbm: float
  measured_at: datetime


class WifiNetworkResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID
  mac: str
  ssid: str | None
  channel: WifiChannel
  last_measurement: WifiMeasurementBriefResponse | None = None
  created_at: datetime
  updated_at: datetime


class WifiMeasurementResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID
  telemetry_message_id: UUID
  wifi_network_id: UUID
  measured_at: datetime
  rssi_dbm: float
  created_at: datetime
  updated_at: datetime


class ScanConfigUpdate(BaseModel):
  """The networks the tag scans from now on. An empty list removes the filter."""

  wifi_network_ids: list[UUID] = Field(max_length=50)
