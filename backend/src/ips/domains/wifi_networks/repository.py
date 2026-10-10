from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.wifi_networks.models import WifiNetwork


class WifiNetworkRepository:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session

  async def list_all(self) -> Sequence[WifiNetwork]:
    query = select(WifiNetwork).order_by(WifiNetwork.ssid.nulls_last(), WifiNetwork.mac)
    result = await self.session.scalars(query)
    return result.all()

  async def get(self, network_id: UUID) -> WifiNetwork | None:
    return await self.session.get(WifiNetwork, network_id)
