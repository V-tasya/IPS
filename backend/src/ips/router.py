from fastapi import APIRouter

from ips.domains.health.router import router as health_router
from ips.errors.schemas import ErrorResponse

router = APIRouter(
  prefix="/api",
  responses={"default": {"model": ErrorResponse, "description": "Error"}},
)
router.include_router(health_router)
