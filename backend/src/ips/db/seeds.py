from io import BytesIO
from typing import TypedDict

from PIL import Image
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.models import AnchorPlacement, Device, DeviceType
from ips.domains.maps.models import Map, PositioningConfig
from ips.domains.wifi_networks.models import WifiNetwork


class DeviceSeed(TypedDict):
  mac: str
  name: str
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
  {"mac": "00:11:22:33:44:01", "name": "Test_Anchor_A", "type": DeviceType.ANCHOR},
  {"mac": "00:11:22:33:44:02", "name": "Test_Anchor_B", "type": DeviceType.ANCHOR},
  {"mac": "00:11:22:33:44:03", "name": "Test_Anchor_C", "type": DeviceType.ANCHOR},
  {"mac": "00:11:22:33:44:EE", "name": "Test_Tag_1", "type": DeviceType.TAG},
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


async def run_seeds(session: AsyncSession) -> None:
  map_result = await session.execute(select(Map).where(Map.name == "Test Map Algorithms"))
  map_record = map_result.scalar_one_or_none()

  img = Image.new("RGB", (1000, 1000), color=(245, 245, 245))
  buffered = BytesIO()
  img.save(buffered, format="PNG")
  map_image_bytes = buffered.getvalue()

  if map_record is None:
    map_record = Map(
      name="Test Map Algorithms",
      image_width_px=1000,
      image_height_px=1000,
      meters_per_pixel=0.01,
      image=map_image_bytes,
      image_media_type="image/png",
    )
    session.add(map_record)
    await session.flush()
  else:
    map_record.image_width_px = 1000
    map_record.image_height_px = 1000
    map_record.meters_per_pixel = 0.01
    if not map_record.image:
      map_record.image = map_image_bytes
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

  devices_by_mac: dict[str, Device] = {}
  for seed in DEVICES_DATA:
    result = await session.execute(select(Device).where(Device.mac == seed["mac"]))
    device = result.scalar_one_or_none()
    if device is None:
      device = Device(**seed)
      session.add(device)
    else:
      device.name = seed["name"]
      device.type = seed["type"]
    devices_by_mac[seed["mac"]] = device

  await session.flush()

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
