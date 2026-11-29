from datetime import datetime
from typing import Literal

from pydantic import JsonValue

from ips.domains.telemetry.schemas import TelemetryMessageResponse
from ips.realtime.ws.schemas import ServerMessageBase

# One topic for every device: the dashboard lists all of them at once.
SERVICE_TOPIC = "service"
MQTT_TOPIC = "mqtt"

MqttMessageResult = Literal["handled", "unknown_topic", "invalid", "failed"]


# Sent on `service` after a service message is saved.
class ServiceMessage(ServerMessageBase):
  type: Literal["service"] = "service"
  telemetry: TelemetryMessageResponse


# Sent on `mqtt` for every message from the broker, valid or not, after it was handled.
class MqttMessage(ServerMessageBase):
  """A message the backend received over MQTT, for debugging. `payload` is the parsed JSON, or
  the text when it is not JSON. `error` says why a message was not handled."""

  type: Literal["mqtt_message"] = "mqtt_message"
  mqtt_topic: str
  payload: JsonValue
  received_at: datetime
  result: MqttMessageResult
  error: str | None
