from typing import Any

import structlog
from fastapi_mqtt import FastMQTT, MQTTConfig
from gmqtt import Client as MQTTClient

from ips.core.config import get_settings
from ips.errors.exceptions import ServiceUnavailableError

log = structlog.get_logger(__name__)
settings = get_settings()

mqtt_config = MQTTConfig(
  host=settings.mqtt_broker_host,
  port=settings.mqtt_broker_port,
  username=settings.mqtt_username,
  password=settings.mqtt_password.get_secret_value(),
  keepalive=60,
)
mqtt = FastMQTT(config=mqtt_config)


class MqttClient:
  def __init__(self) -> None:
    self.fast_mqtt = mqtt

  async def connect(self) -> None:
    await self.fast_mqtt.connection()

  async def disconnect(self) -> None:
    if self.fast_mqtt.client:
      await self.fast_mqtt.client.disconnect()

  @property
  def is_connected(self) -> bool:
    return self.fast_mqtt.client is not None and self.fast_mqtt.client.is_connected

  def publish(self, topic: str, payload: str, qos: int = 1, retain: bool = False) -> None:
    if self.is_connected:
      self.fast_mqtt.client.publish(topic, payload, qos=qos, retain=retain)
      log.debug("mqtt_message_sent", topic=topic)
    else:
      log.warning("mqtt_send_failed", topic=topic, reason="not connected")

      raise ServiceUnavailableError("MQTT broker is unavailable")


@mqtt.on_connect()
def connect(client: MQTTClient, flags: int, rc: int, properties: Any):
  broker = {"host": settings.mqtt_broker_host, "port": settings.mqtt_broker_port}
  if rc == 0:
    log.info("mqtt_connected", **broker, flags=flags)
    client.subscribe("ips/v1/device/+/service")
    client.subscribe("ips/v1/tag/+/telemetry/+")
  else:
    log.error("mqtt_connect_failed", **broker, rc=rc, flags=flags)


@mqtt.on_disconnect()
def disconnect(client: MQTTClient, packet, exc=None):
  if exc is None:
    log.info("mqtt_disconnected")
  else:
    log.warning("mqtt_disconnected", error=str(exc))
