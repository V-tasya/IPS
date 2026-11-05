from typing import Any

import structlog
from gmqtt import Client as MQTTClient

from ips.db.database import Database
from ips.realtime.mqtt.handlers import HANDLERS, MessageContext
from ips.realtime.mqtt.publisher import MqttPublisher
from ips.realtime.mqtt.topics import parse_topic
from ips.realtime.ws.hub import WebSocketHub

log = structlog.get_logger(__name__)


class MqttListener:
  def __init__(self, database: Database, hub: WebSocketHub, publisher: MqttPublisher) -> None:
    self.database = database
    self.hub = hub
    self.publisher = publisher

  async def on_message(
    self, client: MQTTClient, topic: str, payload: bytes, qos: int, properties: Any = None
  ) -> None:
    try:
      log.debug("mqtt_message_received", topic=topic)

      route = parse_topic(topic)
      if not route or route.kind not in HANDLERS:
        log.warning("mqtt_topic_unknown", topic=topic)
        return

      model_class, handler_func = HANDLERS[route.kind]

      try:
        message = model_class.model_validate_json(payload)
      except Exception as e:
        log.warning("mqtt_message_invalid", topic=topic, errors=str(e))
        return

      if hasattr(message, "mac") and message.mac != route.mac:
        log.warning("mqtt_message_invalid", topic=topic, reason="mac mismatch")
        return

      async with self.database.session() as session:
        ctx = MessageContext(session=session, hub=self.hub, publisher=self.publisher)
        await handler_func(ctx, route.mac, message)
        await session.commit()

    except Exception:
      log.exception("mqtt_message_failed", topic=topic)
