from typing import Annotated

from fastapi import Depends

from ips.db.dependencies import SessionDep
from ips.domains.wifi_networks.service import WifiNetworkService


def get_wifi_network_service(session: SessionDep) -> WifiNetworkService:
  return WifiNetworkService(session)


WifiNetworkServiceDep = Annotated[WifiNetworkService, Depends(get_wifi_network_service)]
