from fastapi import APIRouter

from ips.domains.health.router import router as health_router
from ips.errors.schemas import ErrorResponse
from ips.realtime.ws.router import router as ws_router

router = APIRouter(
  prefix="/api",
  responses={"default": {"model": ErrorResponse, "description": "Error"}},
)
router.include_router(health_router)
router.include_router(ws_router)
