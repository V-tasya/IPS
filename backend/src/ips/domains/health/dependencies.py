from typing import Annotated

from fastapi import Depends

from ips.db.dependencies import DatabaseDep
from ips.domains.health.service import HealthService


def get_health_service(database: DatabaseDep) -> HealthService:
  return HealthService(database)


HealthServiceDep = Annotated[HealthService, Depends(get_health_service)]
