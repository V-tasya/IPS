from typing import Annotated

from fastapi import Depends

from ips.db.dependencies import SessionDep
from ips.domains.wifi_networks.service import WifiNetworkService, WifiScanService
from ips.realtime.mqtt.dependencies import MqttPublisherDep


def get_wifi_network_service(session: SessionDep) -> WifiNetworkService:
  return WifiNetworkService(session)


def get_wifi_scan_service(session: SessionDep, publisher: MqttPublisherDep) -> WifiScanService:
  return WifiScanService(session, publisher)


WifiNetworkServiceDep = Annotated[WifiNetworkService, Depends(get_wifi_network_service)]
WifiScanServiceDep = Annotated[WifiScanService, Depends(get_wifi_scan_service)]
