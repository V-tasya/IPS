from io import BytesIO
from typing import TypedDict

from PIL import Image, ImageDraw
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.models import AnchorPlacement, DeviceType
from ips.domains.devices.service import DeviceService
from ips.domains.maps.models import Map, PositioningConfig
from ips.domains.wifi_networks.models import WifiNetwork


class DeviceSeed(TypedDict):
  mac: str
  type: DeviceType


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

POSITIONING_CONFIG_NAME = "Test Config Kalman"
POSITIONING_CONFIG_PARAMETERS = {
  "rssi_weight": 0.2,
  "kalman_q": 0.01,
  "kalman_r": 0.1,
}

MAP_SIZE_PX = 1000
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


async def run_seeds(session: AsyncSession) -> None:
  map_result = await session.execute(select(Map).where(Map.name == "Test Map Algorithms"))
  map_record = map_result.scalar_one_or_none()

  map_image = floor_plan_png()

  if map_record is None:
    map_record = Map(
      name="Test Map Algorithms",
      image_width_px=MAP_SIZE_PX,
      image_height_px=MAP_SIZE_PX,
      meters_per_pixel=0.01,
      image=map_image,
      image_media_type="image/png",
    )
    session.add(map_record)
    await session.flush()
  else:
    map_record.image_width_px = MAP_SIZE_PX
    map_record.image_height_px = MAP_SIZE_PX
    map_record.meters_per_pixel = 0.01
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
      select(AnchorPlacement).where(AnchorPlacement.device_id == device.id)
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
      placement.map_id = map_record.id
      placement.x_m = seed["x_m"]
      placement.y_m = seed["y_m"]

  for seed in WIFI_NETWORKS_DATA:
    result = await session.execute(select(WifiNetwork).where(WifiNetwork.mac == seed["mac"]))
    wifi_network = result.scalar_one_or_none()
    if wifi_network is None:
      session.add(WifiNetwork(**seed))
    else:
      wifi_network.ssid = seed["ssid"]
      wifi_network.channel = seed["channel"]
