from uuid import UUID

from fastapi import APIRouter, status

from ips.domains.maps.dependencies import MapServiceDep
from ips.domains.maps.schemas import MapCreate, MapResponse, MapUpdate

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
