from fastapi import APIRouter, Response, status

from ips.domains.health.dependencies import HealthServiceDep
from ips.domains.health.schemas import HealthResponse, HealthStatus

router = APIRouter(prefix="/health", tags=["health"])


# 200 and 503 share the same body. The Compose healthcheck only looks at the status, and the
# body shows which component failed.
@router.get(
  "",
  responses={status.HTTP_503_SERVICE_UNAVAILABLE: {"model": HealthResponse}},
)
async def get_health(service: HealthServiceDep, response: Response) -> HealthResponse:
  health = await service.check()
  if health.status != HealthStatus.OK:
    response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
  return health
