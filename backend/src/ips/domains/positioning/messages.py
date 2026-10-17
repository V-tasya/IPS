from typing import Literal
from uuid import UUID

from ips.domains.positioning.schemas import TagPositionResponse
from ips.realtime.ws.schemas import ServerMessageBase


def uwb_topic(map_id: UUID) -> str:
  return f"uwb:{map_id}"


# Sent on `uwb:<map_id>` after a tag position computed from UWB ranging is saved on that map.
class UwbMessage(ServerMessageBase):
  type: Literal["uwb"] = "uwb"
  position: TagPositionResponse
