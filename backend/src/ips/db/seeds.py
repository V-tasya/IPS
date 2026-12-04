import math
from datetime import UTC, datetime, timedelta
from io import BytesIO
from typing import TypedDict
from uuid import UUID

from PIL import Image, ImageDraw
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.models import AnchorPlacement, Device, DeviceType
from ips.domains.devices.service import DeviceService
from ips.domains.maps.models import Map, PositioningConfig
from ips.domains.positioning.models import TagPosition
from ips.domains.telemetry.models import (
  DeviceState,
  DeviceStatus,
  TelemetryMessage,
  TelemetryMessageType,
)
from ips.domains.wifi_networks.models import WifiMeasurement, WifiNetwork


class DeviceSeed(TypedDict):
  mac: str
  type: DeviceType


class DeviceStateSeed(TypedDict):
  mac: str
  status: DeviceStatus
  battery_level: int


class AnchorPlacementSeed(TypedDict):
  mac: str
  x_m: float
  y_m: float


class WifiNetworkSeed(TypedDict):
  mac: str
  ssid: str
  channel: int


DEVICES_DATA: tuple[DeviceSeed, ...] = (
  {"mac": "00:11:22:33:44:01", "type": DeviceType.ANCHOR},
  {"mac": "00:11:22:33:44:02", "type": DeviceType.ANCHOR},
  {"mac": "00:11:22:33:44:03", "type": DeviceType.ANCHOR},
  {"mac": "00:11:22:33:44:EE", "type": DeviceType.TAG},
)

TAG_MAC = "00:11:22:33:44:EE"

DEVICE_STATES: tuple[DeviceStateSeed, ...] = (
  {"mac": "00:11:22:33:44:01", "status": DeviceStatus.ACTIVE, "battery_level": 92},
  {"mac": "00:11:22:33:44:02", "status": DeviceStatus.INACTIVE, "battery_level": 64},
  {"mac": "00:11:22:33:44:03", "status": DeviceStatus.ERROR, "battery_level": 11},
  {"mac": TAG_MAC, "status": DeviceStatus.ACTIVE, "battery_level": 78},
)

ANCHOR_PLACEMENTS: tuple[AnchorPlacementSeed, ...] = (
  {"mac": "00:11:22:33:44:01", "x_m": 0.0, "y_m": 0.0},
  {"mac": "00:11:22:33:44:02", "x_m": 10.0, "y_m": 0.0},
  {"mac": "00:11:22:33:44:03", "x_m": 0.0, "y_m": 10.0},
)

WIFI_NETWORKS_DATA: tuple[WifiNetworkSeed, ...] = (
  {"mac": "AA:BB:CC:11:22:33", "ssid": "Office_Network", "channel": 6},
  {"mac": "AA:BB:CC:11:22:13", "ssid": "Guest_Wi-Fi", "channel": 11},
  {"mac": "AA:BB:CC:11:22:34", "ssid": "Lab_Secure", "channel": 1},
)

WIFI_SOURCES: dict[str, tuple[float, float]] = {
  "AA:BB:CC:11:22:33": (2.0, 2.0),
  "AA:BB:CC:11:22:13": (8.5, 3.0),
  "AA:BB:CC:11:22:34": (4.0, 8.5),
}

WIFI_POWER_DBM = -35.0
WIFI_PATH_LOSS_EXPONENT = 3.0

SCANS_PER_ROW = 10
SCAN_INTERVAL = timedelta(seconds=5)

POSITIONING_CONFIG_NAME = "Test Config Kalman"
POSITIONING_CONFIG_PARAMETERS = {
  "rssi_weight": 0.2,
  "kalman_q": 0.01,
  "kalman_r": 0.1,
}

MAP_SIZE_PX = 1000
METERS_PER_PIXEL = 0.01
MAP_SIZE_M = MAP_SIZE_PX * METERS_PER_PIXEL
WALL_COLOR = (40, 40, 40)
FLOOR_PLAN_WALLS: tuple[tuple[int, int, int, int], ...] = (
  (0, 450, 300, 450),
  (400, 450, 1000, 450),
  (0, 600, 600, 600),
  (700, 600, 1000, 600),
  (500, 0, 500, 200),
  (500, 300, 500, 450),
  (450, 600, 450, 750),
  (450, 850, 450, 1000),
)


def floor_plan_png() -> bytes:
  image = Image.new("RGB", (MAP_SIZE_PX, MAP_SIZE_PX), color=(245, 245, 245))
  draw = ImageDraw.Draw(image)
  draw.rectangle((0, 0, MAP_SIZE_PX - 1, MAP_SIZE_PX - 1), outline=WALL_COLOR, width=10)
  for wall in FLOOR_PLAN_WALLS:
    draw.line(wall, fill=WALL_COLOR, width=6)

  buffer = BytesIO()
  image.save(buffer, format="PNG")
  return buffer.getvalue()


def scan_path() -> list[tuple[float, float]]:
  cell_m = MAP_SIZE_M / SCANS_PER_ROW
  columns = range(SCANS_PER_ROW)
  return [
    ((column + 0.5) * cell_m, (row + 0.5) * cell_m)
    for row in range(SCANS_PER_ROW)
    for column in (columns if row % 2 == 0 else reversed(columns))
  ]


def wifi_rssi(point: tuple[float, float], source: tuple[float, float]) -> float:
  distance_m = max(math.dist(point, source), 1.0)
  return round(WIFI_POWER_DBM - 10 * WIFI_PATH_LOSS_EXPONENT * math.log10(distance_m), 1)


async def seed_telemetry(
  session: AsyncSession,
  devices_by_mac: dict[str, Device],
  networks_by_mac: dict[str, WifiNetwork],
  map_id: UUID,
  positioning_config_id: UUID,
) -> None:
  device_ids = [device.id for device in devices_by_mac.values()]
  await session.execute(delete(TelemetryMessage).where(TelemetryMessage.device_id.in_(device_ids)))

  now = datetime.now(UTC)
  for seed in DEVICE_STATES:
    session.add(
      TelemetryMessage(
        device_id=devices_by_mac[seed["mac"]].id,
        type=TelemetryMessageType.SERVICE,
        reported_at=now,
        state=DeviceState(status=seed["status"], battery_level=seed["battery_level"]),
      )
    )

  tag_id = devices_by_mac[TAG_MAC].id
  for age, point in enumerate(reversed(scan_path())):
    measured_at = now - age * SCAN_INTERVAL
    x_m, y_m = point
    session.add(
      TelemetryMessage(
        device_id=tag_id,
        type=TelemetryMessageType.UWB_WIFI,
        reported_at=measured_at,
        tag_positions=[
          TagPosition(
            device_id=tag_id,
            map_id=map_id,
            positioning_config_id=positioning_config_id,
            measured_at=measured_at,
            x_m=x_m,
            y_m=y_m,
          )
        ],
        wifi_measurements=[
          WifiMeasurement(
            wifi_network_id=networks_by_mac[mac].id,
            measured_at=measured_at,
            rssi_dbm=wifi_rssi(point, source),
          )
          for mac, source in WIFI_SOURCES.items()
        ],
      )
    )


async def run_seeds(session: AsyncSession) -> None:
  map_result = await session.execute(select(Map).where(Map.name == "Test Map Algorithms"))
  map_record = map_result.scalar_one_or_none()

  map_image = floor_plan_png()

  if map_record is None:
    map_record = Map(
      name="Test Map Algorithms",
      image_width_px=MAP_SIZE_PX,
      image_height_px=MAP_SIZE_PX,
      meters_per_pixel=METERS_PER_PIXEL,
      image=map_image,
      image_media_type="image/png",
    )
    session.add(map_record)
    await session.flush()
  else:
    map_record.image_width_px = MAP_SIZE_PX
    map_record.image_height_px = MAP_SIZE_PX
    map_record.meters_per_pixel = METERS_PER_PIXEL
    map_record.image = map_image
    map_record.image_media_type = "image/png"

  config_result = await session.execute(
    select(PositioningConfig).where(
      PositioningConfig.map_id == map_record.id,
      PositioningConfig.name == POSITIONING_CONFIG_NAME,
    )
  )
  config = config_result.scalar_one_or_none()
  if config is None:
    config = PositioningConfig(
      map_id=map_record.id,
      name=POSITIONING_CONFIG_NAME,
      parameters=POSITIONING_CONFIG_PARAMETERS.copy(),
    )
    session.add(config)
  else:
    config.parameters = POSITIONING_CONFIG_PARAMETERS.copy()

  device_service = DeviceService(session)
  devices_by_mac = {
    seed["mac"]: await device_service.get_or_create_by_mac(seed["mac"], seed["type"])
    for seed in DEVICES_DATA
  }

  for seed in ANCHOR_PLACEMENTS:
    device = devices_by_mac[seed["mac"]]
    result = await session.execute(
      select(AnchorPlacement).where(
        AnchorPlacement.device_id == device.id, AnchorPlacement.map_id == map_record.id
      )
    )
    placement = result.scalar_one_or_none()
    if placement is None:
      placement = AnchorPlacement(
        device_id=device.id,
        map_id=map_record.id,
        x_m=seed["x_m"],
        y_m=seed["y_m"],
      )
      session.add(placement)
    else:
      placement.x_m = seed["x_m"]
      placement.y_m = seed["y_m"]

  for device in devices_by_mac.values():
    device.pinned_map_id = map_record.id

  networks_by_mac: dict[str, WifiNetwork] = {}
  for seed in WIFI_NETWORKS_DATA:
    result = await session.execute(select(WifiNetwork).where(WifiNetwork.mac == seed["mac"]))
    wifi_network = result.scalar_one_or_none()
    if wifi_network is None:
      wifi_network = WifiNetwork(**seed)
      session.add(wifi_network)
    else:
      wifi_network.ssid = seed["ssid"]
      wifi_network.channel = seed["channel"]
    networks_by_mac[seed["mac"]] = wifi_network

  await session.flush()
  await seed_telemetry(session, devices_by_mac, networks_by_mac, map_record.id, config.id)
