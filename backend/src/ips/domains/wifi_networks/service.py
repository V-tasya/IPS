from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.wifi_networks.errors import WifiNetworkNotFoundError
from ips.domains.wifi_networks.repository import WifiNetworkRepository
from ips.domains.wifi_networks.schemas import WifiMeasurementResponse, WifiNetworkResponse


class WifiNetworkService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.networks = WifiNetworkRepository(session)

  async def list_wifi_networks(self) -> list[WifiNetworkResponse]:
    networks = await self.networks.list_all()
    return [WifiNetworkResponse.model_validate(network) for network in networks]

  async def get_wifi_network(self, network_id: UUID) -> WifiNetworkResponse:
    network = await self.networks.get(network_id)
    if network is None:
      raise WifiNetworkNotFoundError(network_id)
    return WifiNetworkResponse.model_validate(network)

  async def list_measurements(
    self, network_id: UUID, limit: int, before: datetime | None = None
  ) -> list[WifiMeasurementResponse]:
    if await self.networks.get(network_id) is None:
      raise WifiNetworkNotFoundError(network_id)
    measurements = await self.networks.list_measurements(network_id, limit, before)
    return [WifiMeasurementResponse.model_validate(item) for item in measurements]
