from typing import Annotated

from fastapi import Depends

from ips.db.dependencies import DatabaseDep
from ips.domains.health.service import HealthService
from ips.realtime.mqtt.listener import mqtt


def get_health_service(database: DatabaseDep) -> HealthService:
  return HealthService(database, mqtt)


HealthServiceDep = Annotated[HealthService, Depends(get_health_service)]
