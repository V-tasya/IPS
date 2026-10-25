from datetime import datetime
from typing import Annotated, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.maps.dependencies import MapServiceDep, PositioningConfigServiceDep
from ips.domains.maps.schemas import (
  MapResponse,
  MapUpdate,
  PositioningConfigCreate,
  PositioningConfigResponse,
  PositioningConfigUpdate,
  WifiScanResponse,
)
from ips.domains.maps.service import MAX_IMAGE_BYTES, MapService
from ips.domains.positioning.schemas import TagPositionResponse

router = APIRouter(prefix="/maps", tags=["maps"])


@router.get("")
async def list_maps(service: MapServiceDep) -> list[MapResponse]:
  return await service.list_maps()


@router.get("/{map_id}")
async def get_map(map_id: UUID, service: MapServiceDep) -> MapResponse:
  return await service.get_map(map_id)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_map(
  service: MapServiceDep,
  name: Annotated[str, Form(min_length=1, max_length=100)],
  file: Annotated[UploadFile, File()],
) -> MapResponse:
  data = await file.read(MAX_IMAGE_BYTES + 1)
  content_type = file.content_type or ""

  return await service.create_map(name=name, file_data=data, content_type=content_type)


@router.patch("/{map_id}")
async def update_map(map_id: UUID, data: MapUpdate, service: MapServiceDep) -> MapResponse:
  return await service.update_map(map_id, data)


@router.delete("/{map_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_map(map_id: UUID, service: MapServiceDep) -> None:
  await service.delete_map(map_id)


@router.get("/{map_id}/image")
async def get_map_image(map_id: UUID, service: MapServiceDep) -> Response:
  data, media_type = await service.get_image(map_id)
  headers = {
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox",
  }
  return Response(content=data, media_type=media_type, headers=headers)


@router.put("/{map_id}/image")
async def set_map_image(
  map_id: UUID, file: Annotated[UploadFile, File()], service: MapServiceDep
) -> MapResponse:
  # One byte over the limit is enough to reject it, without reading the rest.
  data = await file.read(MAX_IMAGE_BYTES + 1)
  content_type = file.content_type or ""
  return await service.set_image(map_id, data, content_type)


@router.get("/{map_id}/positioning-configs")
async def list_positioning_configs(
  map_id: UUID, service: PositioningConfigServiceDep
) -> list[PositioningConfigResponse]:
  return await service.list_configs(map_id)


@router.post("/{map_id}/positioning-configs", status_code=status.HTTP_201_CREATED)
async def create_positioning_config(
  map_id: UUID, data: PositioningConfigCreate, service: PositioningConfigServiceDep
) -> PositioningConfigResponse:
  return await service.create_config(map_id, data)


@router.get("/{map_id}/positioning-configs/{config_id}")
async def get_positioning_config(
  map_id: UUID, config_id: UUID, service: PositioningConfigServiceDep
) -> PositioningConfigResponse:
  return await service.get_config(map_id, config_id)


@router.patch("/{map_id}/positioning-configs/{config_id}")
async def update_positioning_config(
  map_id: UUID,
  config_id: UUID,
  data: PositioningConfigUpdate,
  service: PositioningConfigServiceDep,
) -> PositioningConfigResponse:
  return await service.update_config(map_id, config_id, data)


@router.delete("/{map_id}/positioning-configs/{config_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_positioning_config(
  map_id: UUID, config_id: UUID, service: PositioningConfigServiceDep
) -> None:
  await service.delete_config(map_id, config_id)


@router.get("/{map_id}/tag-positions/latest", response_model=list[TagPositionResponse])
async def get_latest_tag_positions(
  map_id: UUID,
  service: MapServiceDep,
) -> list[TagPositionResponse]:
  """Ostatnia pozycja każdego taga na mapie"""
  return await service.get_latest_tag_positions(map_id)


@router.get("/{map_id}/tag-positions", response_model=list[TagPositionResponse])
async def get_tag_positions_history(
  map_id: UUID,
  service: MapServiceDep,
  device_id: Optional[UUID] = Query(None, description="Filter by device ID"),
  limit: int = Query(100, ge=1, le=1000, description="Limit of records"),
  since: Optional[datetime] = Query(None, description="Start of time range"),
  before: Optional[datetime] = Query(None, description="End of time range"),
) -> list[TagPositionResponse]:
  return await service.get_tag_positions_history(
    map_id=map_id,
    device_id=device_id,
    limit=limit,
    since=since,
    before=before,
  )


@router.get("/{map_id}/wifi-scans", response_model=list[WifiScanResponse])
async def get_wifi_scans(
  map_id: UUID,
  service: MapServiceDep,
  since: Optional[datetime] = Query(None, description="Beginning of time range for pagination"),
  before: Optional[datetime] = Query(None, description="End of time range for pagination"),
  limit: int = Query(1000, ge=1, le=5000, description="Limit of records (maximum 5000)"),
) -> list[WifiScanResponse]:
  """Data for both heatmaps (networks and channels): tag position and all measured networks."""
  return await service.get_wifi_scans(
    map_id=map_id,
    since=since,
    before=before,
    limit=limit,
  )
