from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query
from pydantic import AwareDatetime

from ips.domains.wifi_networks.dependencies import WifiNetworkServiceDep
from ips.domains.wifi_networks.schemas import WifiMeasurementResponse, WifiNetworkResponse

router = APIRouter(prefix="/wifi-networks", tags=["wifi-networks"])


@router.get("")
async def list_wifi_networks(
  service: WifiNetworkServiceDep,
  map_id: Annotated[UUID | None, Query(description="Filter networks measured on this map")] = None,
) -> list[WifiNetworkResponse]:
  return await service.list_wifi_networks(map_id=map_id)


@router.get("/{network_id}")
async def get_wifi_network(network_id: UUID, service: WifiNetworkServiceDep) -> WifiNetworkResponse:
  return await service.get_wifi_network(network_id)


@router.get("/{network_id}/measurements")
async def list_wifi_measurements(
  network_id: UUID,
  service: WifiNetworkServiceDep,
  limit: Annotated[int, Query(ge=1, le=500)] = 50,
  before: Annotated[AwareDatetime | None, Query()] = None,
) -> list[WifiMeasurementResponse]:
  return await service.list_measurements(network_id, limit, before)
