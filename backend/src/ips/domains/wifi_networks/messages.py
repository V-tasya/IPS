from typing import Literal
from uuid import UUID

from ips.domains.wifi_networks.schemas import WifiNetworkResponse
from ips.realtime.ws.schemas import ServerMessageBase

# One topic for every tag: a scan is started from the dashboard and its result shown there.
WIFI_SCANS_TOPIC = "wifi_scans"


# Sent on `wifi_scans` after the result of a Wi-Fi scan (`telemetry/scan` over MQTT) is saved.
class WifiScanMessage(ServerMessageBase):
  """The networks one tag found in a scan, each with the measurement from that scan."""

  type: Literal["wifi_scan"] = "wifi_scan"
  device_id: UUID
  networks: list[WifiNetworkResponse]
