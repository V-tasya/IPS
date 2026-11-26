from typing import Literal
from uuid import UUID

from ips.domains.positioning.schemas import TagPositionResponse, WifiScanResponse
from ips.realtime.ws.schemas import ServerMessageBase


def uwb_topic(map_id: UUID) -> str:
  return f"uwb:{map_id}"


def map_wifi_scans_topic(map_id: UUID) -> str:
  return f"map_wifi_scans:{map_id}"


# Sent on `uwb:<map_id>` after a tag position computed from UWB ranging is saved on that map.
class UwbMessage(ServerMessageBase):
  type: Literal["uwb"] = "uwb"
  position: TagPositionResponse


# Sent on `map_wifi_scans:<map_id>` after a Wi-Fi scan with a tag position on that map is saved
# (`telemetry/uwb-scan` over MQTT).
class MapWifiScanMessage(ServerMessageBase):
  """A new point of the Wi-Fi heatmaps of a map, as `GET /api/maps/{id}/wifi-scans` lists it."""

  type: Literal["map_wifi_scan"] = "map_wifi_scan"
  scan: WifiScanResponse
