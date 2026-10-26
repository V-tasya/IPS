from typing import Literal

from ips.domains.telemetry.schemas import TelemetryMessageResponse
from ips.realtime.ws.schemas import ServerMessageBase

# One topic for every device: the dashboard lists all of them at once.
SERVICE_TOPIC = "service"


# Sent on `service` after a service message is saved.
class ServiceMessage(ServerMessageBase):
  type: Literal["service"] = "service"
  telemetry: TelemetryMessageResponse
