import json
from datetime import UTC, datetime
from typing import Any

import structlog
from gmqtt import Client as MQTTClient
from pydantic import JsonValue

from ips.db.database import Database
from ips.domains.telemetry.messages import MQTT_TOPIC, MqttMessage, MqttMessageResult
from ips.realtime.mqtt.handlers import HANDLERS, MessageContext
from ips.realtime.mqtt.publisher import MqttPublisher
from ips.realtime.mqtt.topics import parse_topic
from ips.realtime.ws.hub import WebSocketHub

log = structlog.get_logger(__name__)


def decode_payload(payload: bytes) -> JsonValue:
  try:
    return json.loads(payload)
  except ValueError:
    return payload.decode("utf-8", errors="replace")


class MqttListener:
  def __init__(self, database: Database, hub: WebSocketHub, publisher: MqttPublisher) -> None:
    self.database = database
    self.hub = hub
    self.publisher = publisher

  async def on_message(
    self, client: MQTTClient, topic: str, payload: bytes, qos: int, properties: Any = None
  ) -> None:
    received_at = datetime.now(UTC)
    result, error = await self.handle(topic, payload)
    self.hub.publish(
      MQTT_TOPIC,
      MqttMessage(
        mqtt_topic=topic,
        payload=decode_payload(payload),
        received_at=received_at,
        result=result,
        error=error,
      ),
    )

  async def handle(self, topic: str, payload: bytes) -> tuple[MqttMessageResult, str | None]:
    try:
      log.debug("mqtt_message_received", topic=topic)

      route = parse_topic(topic)
      if not route or route.kind not in HANDLERS:
        log.warning("mqtt_topic_unknown", topic=topic)
        return "unknown_topic", None

      model_class, handler_func = HANDLERS[route.kind]

      try:
        message = model_class.model_validate_json(payload)
      except Exception as e:
        log.warning("mqtt_message_invalid", topic=topic, errors=str(e))
        return "invalid", str(e)

      if hasattr(message, "mac") and message.mac != route.mac:
        log.warning("mqtt_message_invalid", topic=topic, reason="mac mismatch")
        return "invalid", "The MAC in the payload does not match the topic"

      async with self.database.session() as session:
        ctx = MessageContext(session=session, hub=self.hub, publisher=self.publisher)
        await handler_func(ctx, route.mac, message)
      return "handled", None

    except Exception as e:
      log.exception("mqtt_message_failed", topic=topic)
      return "failed", repr(e)
