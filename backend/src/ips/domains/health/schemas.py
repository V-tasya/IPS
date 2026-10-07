from enum import StrEnum

from pydantic import BaseModel


class HealthStatus(StrEnum):
  OK = "ok"
  UNAVAILABLE = "unavailable"


class ComponentHealth(BaseModel):
  name: str
  status: HealthStatus
  latency_ms: float | None = None


class HealthResponse(BaseModel):
  status: HealthStatus
  version: str
  components: list[ComponentHealth]
