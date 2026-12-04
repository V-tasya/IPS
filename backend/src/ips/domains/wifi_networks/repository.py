from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from sqlalchemy import delete, or_, select, true
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from ips.domains.positioning.models import TagPosition
from ips.domains.telemetry.models import TelemetryMessage
from ips.domains.wifi_networks.models import TagScanNetwork, WifiMeasurement, WifiNetwork


def latest_measurement(map_id: UUID | None = None) -> type[WifiMeasurement]:
  query = (
    select(WifiMeasurement)
    .where(WifiMeasurement.wifi_network_id == WifiNetwork.id)
    .order_by(WifiMeasurement.measured_at.desc())
    .limit(1)
    .correlate(WifiNetwork)
  )
  if map_id is not None:
    # A scan counts for a map when the tag had a position there or was pinned to it.
    query = (
      query.join(TelemetryMessage, TelemetryMessage.id == WifiMeasurement.telemetry_message_id)
      .join(TagPosition, TagPosition.telemetry_message_id == TelemetryMessage.id, isouter=True)
      .where(or_(TagPosition.map_id == map_id, TelemetryMessage.map_id == map_id))
    )
  return aliased(WifiMeasurement, query.lateral())


class WifiNetworkRepository:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session

  async def get(self, network_id: UUID) -> WifiNetwork | None:
    return await self.session.get(WifiNetwork, network_id)

  async def list_measurements(
    self, network_id: UUID, limit: int, before: datetime | None
  ) -> Sequence[WifiMeasurement]:
    query = select(WifiMeasurement).where(WifiMeasurement.wifi_network_id == network_id)
    if before is not None:
      query = query.where(WifiMeasurement.measured_at < before)
    query = query.order_by(WifiMeasurement.measured_at.desc(), WifiMeasurement.id.desc()).limit(
      limit
    )
    result = await self.session.scalars(query)
    return result.all()

  async def find_by_mac(self, mac: str) -> WifiNetwork | None:
    query = select(WifiNetwork).where(WifiNetwork.mac == mac)
    return await self.session.scalar(query)

  async def add_network(self, network: WifiNetwork) -> None:
    self.session.add(network)
    await self.session.flush()

  async def delete(self, network: WifiNetwork) -> None:
    await self.session.delete(network)
    await self.session.flush()

  async def list_with_latest_measurement(
    self, map_id: UUID | None = None, network_ids: Sequence[UUID] | None = None
  ) -> list[tuple[WifiNetwork, WifiMeasurement | None]]:
    latest = latest_measurement(map_id)
    query = (
      select(WifiNetwork, latest)
      .join(latest, true(), isouter=map_id is None)
      .order_by(WifiNetwork.ssid.nulls_last(), WifiNetwork.mac)
    )
    if network_ids is not None:
      query = query.where(WifiNetwork.id.in_(network_ids))
    result = await self.session.execute(query)
    return list(result.tuples().all())

  async def get_with_latest_measurement(
    self, network_id: UUID
  ) -> tuple[WifiNetwork, WifiMeasurement | None] | None:
    latest = latest_measurement()
    query = (
      select(WifiNetwork, latest).outerjoin(latest, true()).where(WifiNetwork.id == network_id)
    )
    result = await self.session.execute(query)
    return result.tuples().first()

  async def list_by_ids(self, network_ids: Sequence[UUID]) -> Sequence[WifiNetwork]:
    result = await self.session.scalars(select(WifiNetwork).where(WifiNetwork.id.in_(network_ids)))
    return result.all()

  async def list_scan_network_ids(self, device_id: UUID) -> list[UUID]:
    query = select(TagScanNetwork.wifi_network_id).where(TagScanNetwork.device_id == device_id)
    result = await self.session.scalars(query)
    return list(result.all())

  async def replace_scan_networks(self, device_id: UUID, network_ids: Sequence[UUID]) -> None:
    await self.session.execute(delete(TagScanNetwork).where(TagScanNetwork.device_id == device_id))
    self.session.add_all(
      TagScanNetwork(device_id=device_id, wifi_network_id=network_id) for network_id in network_ids
    )
    await self.session.flush()
