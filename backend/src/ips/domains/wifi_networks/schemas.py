from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

WifiChannel = Annotated[int, Field(ge=1, le=13)]


class WifiNetworkResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID
  mac: str
  ssid: str | None
  channel: WifiChannel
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
