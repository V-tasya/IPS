from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, status
from pydantic import AwareDatetime

from ips.domains.devices.dependencies import DeviceServiceDep
from ips.domains.devices.models import DeviceType
from ips.domains.devices.schemas import (
  AnchorPlacementResponse,
  AnchorPlacementUpsert,
  DeviceCreate,
  DeviceResponse,
  DeviceUpdate,
)
from ips.domains.telemetry.dependencies import TelemetryServiceDep
from ips.domains.telemetry.models import TelemetryMessageType
from ips.domains.telemetry.schemas import TelemetryMessageResponse

router = APIRouter(prefix="/devices", tags=["devices"])


@router.get("")
async def list_devices(
  service: DeviceServiceDep,
  device_type: Annotated[DeviceType | None, Query(alias="type")] = None,
  map_id: Annotated[UUID | None, Query(description="Only anchors placed on this map")] = None,
) -> list[DeviceResponse]:
  return await service.list_devices(device_type, map_id)


@router.get("/{device_id}")
async def get_device(device_id: UUID, service: DeviceServiceDep) -> DeviceResponse:
  return await service.get_device(device_id)


@router.put("/{device_id}/placement")
async def set_device_placement(
  device_id: UUID, data: AnchorPlacementUpsert, service: DeviceServiceDep
) -> AnchorPlacementResponse:
  return await service.set_placement(device_id, data)


@router.delete("/{device_id}/placement", status_code=status.HTTP_204_NO_CONTENT)
async def delete_device_placement(device_id: UUID, service: DeviceServiceDep) -> None:
  await service.delete_placement(device_id)


@router.get("/{device_id}/telemetry")
async def list_device_telemetry(
  device_id: UUID,
  service: TelemetryServiceDep,
  type: Annotated[
    TelemetryMessageType | None, Query(description="Filter by telemetry message type")
  ] = None,
  limit: Annotated[int, Query(ge=1, le=500)] = 50,
  before: Annotated[
    AwareDatetime | None,
    Query(description="Only messages reported before this time, for the next page"),
  ] = None,
) -> list[TelemetryMessageResponse]:
  return await service.list_telemetry(device_id, limit, before, type)
