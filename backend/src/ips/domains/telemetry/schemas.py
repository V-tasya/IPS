from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from ips.domains.telemetry.models import DeviceStatus, TelemetryMessageType


class DeviceStateResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  status: DeviceStatus
  battery_level: int | None


class TelemetryMessageResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID
  device_id: UUID
  type: TelemetryMessageType
  reported_at: datetime
  state: DeviceStateResponse | None
  created_at: datetime


class DeviceStateCreate(BaseModel):
  status: DeviceStatus
  battery_level: int | None = None


class TelemetryCreate(BaseModel):
  device_id: UUID
  type: TelemetryMessageType
  reported_at: datetime
  state: DeviceStateCreate
