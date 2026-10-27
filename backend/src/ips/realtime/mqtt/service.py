import datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import DeviceNotFoundError
from ips.domains.devices.models import Device, DeviceType
from ips.domains.devices.repository import DeviceRepository
from ips.domains.maps.repository import MapRepository
from ips.domains.positioning.repository import PositioningRepository
from ips.domains.positioning.schemas import (
  UwbMeasurementCreate,
)
from ips.domains.positioning.service import PositioningService
from ips.domains.telemetry.repository import TelemetryRepository
from ips.domains.telemetry.schemas import DeviceStateCreate, TelemetryCreate
from ips.domains.telemetry.service import TelemetryService
from ips.domains.wifi_networks.repository import WifiNetworkRepository
from ips.domains.wifi_networks.schemas import (
  WifiMeasurementCreate,
  WifiNetworkCreate,
)
from ips.domains.wifi_networks.service import WifiNetworkService


class MqttService:
  def __init__(self, db_session: AsyncSession) -> None:
    self.db_session = db_session

    self.devices = DeviceRepository(self.db_session)
    self.maps = MapRepository(self.db_session)
    self.positioning = PositioningRepository(self.db_session)
    self.telemetry = TelemetryRepository(self.db_session)
    self.wifi_networks = WifiNetworkRepository(self.db_session)

  async def process_incoming_message(self, payload_dict: dict, message_type: str) -> None:
    if message_type == "service":
      await self._process_service_telemetry(payload_dict)

    elif message_type == "uwb":
      await self._process_uwb_telemetry(payload_dict)

    elif message_type == "scans":
      await self._process_scans_telemetry(payload_dict)

    else:
      raise ValueError(f"Unknown telemetry type: {message_type}")

  async def _process_service_telemetry(self, payload_dict: dict[str, Any]) -> None:
    mac = payload_dict["mac"]
    device = await self.devices.find_by_mac(mac)

    if device is None:
      dev_type = DeviceType(payload_dict["type"])
      max_num_stmt = select(func.max(Device.number)).where(Device.type == dev_type)
      max_result = await self.db_session.execute(max_num_stmt)
      max_num = max_result.scalar_one_or_none()
      next_number = 1 if max_num is None else max_num + 1

      prefix = "A" if dev_type == DeviceType.ANCHOR else "T"
      device_name = f"{prefix}{next_number}"

      device = Device(mac=mac, name=device_name, type=dev_type, number=next_number)

      await self.devices.add(device)
      await self.db_session.flush()
    telemetry_data = TelemetryCreate(
      device_id=device.id,
      type=payload_dict["type"],
      reported_at=payload_dict["ts"],
      state=DeviceStateCreate(status=payload_dict["st"], battery_level=payload_dict.get("bat")),
    )
    telemetry_service = TelemetryService(self.db_session)
    await telemetry_service.create_telemetry(device_id=device.id, data=telemetry_data)

  async def _process_uwb_telemetry(self, payload_dict: dict[str, Any]) -> None:
    mac = payload_dict["mac"]
    device = await self.devices.find_by_mac(mac)
    if device is None:
      raise DeviceNotFoundError(mac)

    base_ts = payload_dict["ts"]

    uwb_service = PositioningService(self.db_session)
    wifi_service = WifiNetworkService(self.db_session)

    for uwb_block in payload_dict.get("uwb", []):
      dt = uwb_block.get("dt", 0)
      measured_at = datetime.datetime.fromtimestamp((base_ts + dt) / 1000, tz=datetime.UTC)

      for anchor in uwb_block.get("anc", []):
        anchor_device = await self.devices.find_by_mac(anchor["mac"])
        if anchor_device is None:
          continue

        uwb_data = UwbMeasurementCreate(
          anchor_device_id=anchor_device.id,
          measured_at=measured_at,
          distance_m=anchor["dist"],
          rssi_dbm=anchor["rssi"],
          fpp_dbm=anchor["fpp"],
        )

        await uwb_service.create_uwb_scan_telemetry(device_id=anchor_device.id, data=uwb_data)

    for scan_group in payload_dict.get("scans", []):
      dt = scan_group.get("dt", 0)
      measured_at = datetime.datetime.fromtimestamp((base_ts + dt) / 1000, tz=datetime.UTC)

      if scan_group.get("type") == "wifi":
        for item in scan_group.get("net", []):
          scan_data = WifiNetworkCreate(
            mac=item["mac"],
            ssid=item["ssid"],
            channel=item["channel"],
            measurements=[
              WifiMeasurementCreate(
                measured_at=measured_at,
                rssi_dbm=item["rssi"],
              )
            ],
          )
          await wifi_service.create_wifi_scan(device_id=device.id, data=scan_data)

  async def _process_scans_telemetry(self, payload_dict: dict[str, Any]) -> None:
    mac = payload_dict["mac"]
    device = await self.devices.find_by_mac(mac)
    if device is None:
      raise DeviceNotFoundError(mac)
    wifi_service = WifiNetworkService(self.db_session)
    for measurement in payload_dict["scans"]:
      scan_data = WifiNetworkCreate(
        mac=measurement["mac"],
        ssid=measurement["ssid"],
        channel=measurement["channel"],
        measurements=[
          WifiMeasurementCreate(
            measured_at=payload_dict["ts"],
            rssi_dbm=measurement["rssi"],
          )
        ],
      )
      await wifi_service.create_wifi_scan(device_id=device.id, data=scan_data)
