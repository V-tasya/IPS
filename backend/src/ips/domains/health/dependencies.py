from typing import Annotated

from fastapi import Depends

from ips.db.dependencies import DatabaseDep
from ips.domains.health.service import HealthService
from ips.realtime.mqtt.dependencies import MqttClientDep


def get_health_service(database: DatabaseDep, mqtt: MqttClientDep) -> HealthService:
  return HealthService(database, mqtt)


HealthServiceDep = Annotated[HealthService, Depends(get_health_service)]
