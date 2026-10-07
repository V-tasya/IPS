import structlog

from ips.core.config import APP_VERSION
from ips.db.database import Database, DatabaseUnavailableError
from ips.domains.health.schemas import ComponentHealth, HealthResponse, HealthStatus

log = structlog.get_logger(__name__)


class HealthService:
  def __init__(self, database: Database) -> None:
    self.database = database

  async def check(self) -> HealthResponse:
    components = [await self.check_database()]
    healthy = all(component.status == HealthStatus.OK for component in components)
    return HealthResponse(
      status=HealthStatus.OK if healthy else HealthStatus.UNAVAILABLE,
      version=APP_VERSION,
      components=components,
    )

  async def check_database(self) -> ComponentHealth:
    try:
      latency_ms = await self.database.ping()
    except DatabaseUnavailableError as exc:
      log.warning("health_check_failed", component="database", context=exc.context)
      return ComponentHealth(name="database", status=HealthStatus.UNAVAILABLE)
    return ComponentHealth(
      name="database",
      status=HealthStatus.OK,
      latency_ms=round(latency_ms, 1),
    )
