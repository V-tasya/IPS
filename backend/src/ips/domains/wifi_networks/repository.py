from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.wifi_networks.models import WifiMeasurement, WifiNetwork


class WifiNetworkRepository:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session

  async def list_all(self) -> Sequence[WifiNetwork]:
    query = select(WifiNetwork).order_by(WifiNetwork.ssid.nulls_last(), WifiNetwork.mac)
    result = await self.session.scalars(query)
    return result.all()

  async def get(self, network_id: UUID) -> WifiNetwork | None:
    return await self.session.get(WifiNetwork, network_id)

  async def list_measurements(
    self, network_id: UUID, limit: int, before: datetime | None
  ) -> Sequence[WifiMeasurement]:
    query = select(WifiMeasurement).where(WifiMeasurement.wifi_network_id == network_id)
    if before is not None:
      query = query.where(WifiMeasurement.measured_at < before)
    query = (
      query.order_by(WifiMeasurement.measured_at.desc(), WifiMeasurement.id.desc())
      .limit(limit)
    )
    result = await self.session.scalars(query)
    return result.all()
