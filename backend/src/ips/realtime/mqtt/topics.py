from dataclasses import dataclass
from enum import Enum


class TopicKind(Enum):
  SERVICE = "service"
  UWB = "uwb"
  UWB_SCAN = "uwb_scan"
  SCAN = "scan"
  UWB_REALTIME = "uwb_realtime"


@dataclass(frozen=True)
class ParsedTopic:
  kind: TopicKind
  mac: str


def parse_topic(topic: str) -> ParsedTopic | None:
  parts = topic.split("/")

  if len(parts) < 5 or parts[0] != "ips" or parts[1] != "v1":
    return None

  if len(parts) == 5 and parts[2] == "device" and parts[4] == "service":
    mac = parts[3]
    return ParsedTopic(kind=TopicKind.SERVICE, mac=mac)

  if len(parts) == 6 and parts[2] == "tag" and parts[4] == "telemetry":
    mac = parts[3]
    sub = parts[5]

    if sub == "uwb":
      return ParsedTopic(kind=TopicKind.UWB, mac=mac)
    if sub == "uwb-scan":
      return ParsedTopic(kind=TopicKind.UWB_SCAN, mac=mac)
    if sub == "scan":
      return ParsedTopic(kind=TopicKind.SCAN, mac=mac)
    if sub == "uwb-realtime":
      return ParsedTopic(kind=TopicKind.UWB_REALTIME, mac=mac)
  return None


def to_wire_mac(mac: str) -> str:
  return mac.replace(":", "").replace("-", "").upper()


def scan_config_topic(mac: str) -> str:
  return f"ips/v1/tag/{to_wire_mac(mac)}/config/scan"


def scan_command_topic(mac: str) -> str:
  return f"ips/v1/tag/{to_wire_mac(mac)}/cmd/scan"
