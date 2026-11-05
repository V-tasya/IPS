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

  if len(parts) >= 5 and parts[0] == "ips" and parts[1] == "v1":
    mac = parts[3]
    if parts[2] == "device" and parts[4] == "service":
      return ParsedTopic(kind=TopicKind.SERVICE, mac=mac)
    elif parts[2] == "tag" and len(parts) >= 6:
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
