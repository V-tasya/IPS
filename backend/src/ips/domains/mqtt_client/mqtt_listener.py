import json
from typing import Any

import structlog
from fastapi_mqtt import FastMQTT, MQTTConfig
from gmqtt import Client as MQTTClient

from ips.core.config import get_settings
from ips.db.instance import db
from ips.domains.mqtt_client.income_schemas import (
  ScanSnapshotSchema,
  ServiceTelemetrySchema,
  UwbScanTelemetrySchema,
)
from ips.domains.mqtt_client.service import MqttService

log = structlog.get_logger(__name__)

settings = get_settings()

# check the right host ( ex."broker.mqtt-dashboard.com")
mqtt_config = MQTTConfig(
  host=settings.mqtt_broker_host, port=settings.mqtt_broker_port, keepalive=60
)
mqtt = FastMQTT(config=mqtt_config)


@mqtt.on_message()
async def message(client: MQTTClient, topic, payload, qos, properties: Any = None):
  try:
    data = json.loads(payload.decode())
    log.debug("mqtt_message_received", topic=topic, payload=data)

    if "st" in data:
      validated_data = ServiceTelemetrySchema(**data)
      log.debug("mqtt_service_message", topic=topic, mac=validated_data.mac)

      payload_dict_st = validated_data.model_dump()
      async with db.session() as session:
        service = MqttService(session)
        await service.process_incoming_message(payload_dict_st, "service")
        await session.commit()

    elif "scans" in data and "uwb" not in data:
      validated_data = ScanSnapshotSchema(**data)
      log.debug("mqtt_scans_message", topic=topic, mac=validated_data.mac)

      payload_dict_scans = validated_data.model_dump()
      async with db.session() as session:
        service = MqttService(session)
        await service.process_incoming_message(payload_dict_scans, "scans")
        await session.commit()

    elif "uwb" in data:
      validated_data = UwbScanTelemetrySchema(**data)
      log.debug("mqtt_uwb_message", topic=topic, mac=validated_data.mac)

      payload_dict_uwb = validated_data.model_dump()
      async with db.session() as session:
        service = MqttService(session)
        await service.process_incoming_message(payload_dict_uwb, "uwb")
        await session.commit()

    else:
      log.warning("mqtt_message_unrecognized", topic=topic, keys=sorted(data))

  except json.JSONDecodeError:
    log.warning("mqtt_message_invalid_json", topic=topic)
  except Exception:
    log.exception("mqtt_message_failed", topic=topic)


@mqtt.on_connect()
def connect(client: MQTTClient, flags: int, rc: int, properties: Any):
  broker = {"host": settings.mqtt_broker_host, "port": settings.mqtt_broker_port}
  if rc == 0:
    log.info("mqtt_connected", **broker, flags=flags)
    client.subscribe("ips/#")
  else:
    log.error("mqtt_connect_failed", **broker, rc=rc, flags=flags)


async def publish_message(topic: str, message: str):
  if mqtt.client:
    mqtt.client.publish(topic, message)
  else:
    raise RuntimeError("MQTT client is not initialized")


@mqtt.on_disconnect()
def disconnect(client: MQTTClient, packet, exc=None):
  if exc is None:
    log.info("mqtt_disconnected")
  else:
    log.warning("mqtt_disconnected", error=str(exc))
