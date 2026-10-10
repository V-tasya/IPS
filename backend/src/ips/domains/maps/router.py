from uuid import UUID

from fastapi import APIRouter, Response, UploadFile, status

from ips.domains.maps.dependencies import MapServiceDep
from ips.domains.maps.schemas import MapCreate, MapResponse, MapUpdate
from ips.domains.maps.service import MAX_IMAGE_BYTES

router = APIRouter(prefix="/maps", tags=["maps"])


@router.get("")
async def list_maps(service: MapServiceDep) -> list[MapResponse]:
  return await service.list_maps()


@router.get("/{map_id}")
async def get_map(map_id: UUID, service: MapServiceDep) -> MapResponse:
  return await service.get_map(map_id)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_map(data: MapCreate, service: MapServiceDep) -> MapResponse:
  return await service.create_map(data)


@router.patch("/{map_id}")
async def update_map(map_id: UUID, data: MapUpdate, service: MapServiceDep) -> MapResponse:
  return await service.update_map(map_id, data)


@router.delete("/{map_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_map(map_id: UUID, service: MapServiceDep) -> None:
  await service.delete_map(map_id)


@router.get("/{map_id}/image")
async def get_map_image(map_id: UUID, service: MapServiceDep) -> Response:
  data, media_type = await service.get_image(map_id)
  return Response(content=data, media_type=media_type)


@router.put("/{map_id}/image")
async def set_map_image(map_id: UUID, file: UploadFile, service: MapServiceDep) -> MapResponse:
  # One byte over the limit is enough to reject it, without reading the rest.
  data = await file.read(MAX_IMAGE_BYTES + 1)
  return await service.set_image(map_id, data)


@router.delete("/{map_id}/image")
async def delete_map_image(map_id: UUID, service: MapServiceDep) -> MapResponse:
  return await service.clear_image(map_id)
