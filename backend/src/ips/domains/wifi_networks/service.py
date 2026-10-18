from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import DeviceNotFoundError
from ips.domains.devices.models import Device, DeviceType
from ips.domains.devices.repository import DeviceRepository
from ips.domains.telemetry.models import TelemetryMessage, TelemetryMessageType
from ips.domains.telemetry.repository import TelemetryRepository
from ips.domains.wifi_networks.errors import WifiNetworkNotFoundError
from ips.domains.wifi_networks.models import WifiMeasurement, WifiNetwork
from ips.domains.wifi_networks.repository import WifiNetworkRepository
from ips.domains.wifi_networks.schemas import (
  WifiMeasurementResponse,
  WifiNetworkCreate,
  WifiNetworkResponse,
)


class WifiNetworkService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.networks = WifiNetworkRepository(session)
    self.devices = DeviceRepository(session)
    self.telemetry = TelemetryRepository(session)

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

  async def create_wifi_scan(self, device_id: UUID, data: WifiNetworkCreate) -> None:
    if not await self.devices.exists(device_id):
      raise DeviceNotFoundError(device_id)

    wifi_measurements = []
    for item in data.measurements:
      wifi_net = await self.networks.find_by_mac(data.mac)
      if wifi_net is None:
        wifi_net = WifiNetwork(
          mac=data.mac,
          ssid=data.ssid,
          channel=data.channel,
        )
        await self.networks.add_network(wifi_net)
      else:
        wifi_net.ssid = data.ssid
        wifi_net.channel = data.channel

      measurement = WifiMeasurement(
        wifi_network_id=wifi_net.id,
        measured_at=item.measured_at,
        rssi_dbm=item.rssi_dbm,
      )
      wifi_measurements.append(measurement)

    message = TelemetryMessage(
      device_id=device_id,
      type=TelemetryMessageType.UWB_WIFI,
      reported_at=data.measurements[0].measured_at,
      wifi_measurements=wifi_measurements,
    )

    await self.telemetry.add(message)
    await self.session.commit()
