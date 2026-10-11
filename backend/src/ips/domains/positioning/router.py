from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query
from pydantic import AwareDatetime

from ips.domains.positioning.dependencies import PositioningServiceDep
from ips.domains.positioning.schemas import TagPositionResponse, UwbMeasurementResponse

router = APIRouter(prefix="/positioning", tags=["positioning"])


@router.get("/tag-positions")
async def list_tag_positions(
  service: PositioningServiceDep,
  map_id: UUID,
  device_id: UUID | None = None,
  limit: Annotated[int, Query(ge=1, le=500)] = 50,
  before: Annotated[AwareDatetime | None, Query()] = None,
) -> list[TagPositionResponse]:
  return await service.list_tag_positions(map_id, device_id, limit, before)


@router.get("/uwb-measurements")
async def list_uwb_measurements(
  service: PositioningServiceDep,
  anchor_device_id: UUID | None = None,
  telemetry_message_id: UUID | None = None,
  limit: Annotated[int, Query(ge=1, le=500)] = 50,
  before: Annotated[AwareDatetime | None, Query()] = None,
) -> list[UwbMeasurementResponse]:
  return await service.list_uwb_measurements(
    anchor_device_id, telemetry_message_id, limit, before
  )