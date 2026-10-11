from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query
from pydantic import AwareDatetime

from ips.domains.telemetry.dependencies import TelemetryServiceDep
from ips.domains.telemetry.schemas import TelemetryMessageResponse

router = APIRouter(prefix="/telemetry", tags=["telemetry"])


@router.get("")
async def list_telemetry(
  service: TelemetryServiceDep,
  device_id: UUID,
  limit: Annotated[int, Query(ge=1, le=500)] = 50,
  before: Annotated[
    AwareDatetime | None,
    Query(description="Only messages reported before this time, for the next page"),
  ] = None,
) -> list[TelemetryMessageResponse]:
  return await service.list_telemetry(device_id, limit, before)
