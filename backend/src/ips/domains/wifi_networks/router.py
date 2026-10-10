from uuid import UUID

from fastapi import APIRouter

from ips.domains.wifi_networks.dependencies import WifiNetworkServiceDep
from ips.domains.wifi_networks.schemas import WifiNetworkResponse

router = APIRouter(prefix="/wifi-networks", tags=["wifi-networks"])


@router.get("")
async def list_wifi_networks(service: WifiNetworkServiceDep) -> list[WifiNetworkResponse]:
  return await service.list_wifi_networks()


@router.get("/{network_id}")
async def get_wifi_network(network_id: UUID, service: WifiNetworkServiceDep) -> WifiNetworkResponse:
  return await service.get_wifi_network(network_id)
