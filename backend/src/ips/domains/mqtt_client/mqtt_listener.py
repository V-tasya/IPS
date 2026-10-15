import json
from typing import Any

from fastapi_mqtt import FastMQTT, MQTTConfig
from gmqtt import Client as MQTTClient

from ips.core.config import get_settings
from ips.db.instance import db
from ips.domains.mqtt_client.income_schemas import (
  ServiceTelemetrySchema,
  UwbScanTelemetrySchema,
  UwbTelemetrySchema,
)
from ips.domains.mqtt_client.service import MqttService

settings = get_settings()
print(
  f"DEBUG MQTT CONFIG -> Host: '{settings.mqtt_broker_host}', Port: {settings.mqtt_broker_port}"
)

# check the right host ( ex."broker.mqtt-dashboard.com")
mqtt_config = MQTTConfig(
  host=settings.mqtt_broker_host, port=settings.mqtt_broker_port, keepalive=60
)
mqtt = FastMQTT(config=mqtt_config)


@mqtt.on_message()
async def message(client: MQTTClient, topic, payload, qos, properties: Any = None):
  print(f"RAW MQTT PACKET RECEIVED -> Topic: {topic} | Payload: {payload}", flush=True)
  try:
    data = json.loads(payload.decode())
    print(f"Got the data {topic}: {data}")

    if "st" in data:
      validated_data = ServiceTelemetrySchema(**data)
      print("Telemetry:", validated_data)

      payload_dict_st = validated_data.model_dump()
      async with db.session() as session:
        service = MqttService(session)
        await service.process_incoming_message(payload_dict_st, "service")
        await session.commit()

    elif "scans" in data:
      validated_data = UwbScanTelemetrySchema(
        **data
      )  # добавить или и другой схемат, потому что сканс есть в 2ух файлах!!!
      print("Scans:", validated_data)

      payload_dict_scans = validated_data.model_dump()
      async with db.session() as session:
        service = MqttService(session)
        await service.process_incoming_message(payload_dict_scans, "scans")
        await session.commit()

    elif "uwb" in data:
      validated_data = UwbTelemetrySchema(**data)
      print("UWB:", validated_data)

      payload_dict_uwb = validated_data.model_dump()
      async with db.session() as session:
        service = MqttService(session)
        await service.process_incoming_message(payload_dict_uwb, "uwb")
        await session.commit()

    else:
      print("Unrecognise format")

  except json.JSONDecodeError:
    print("Error: Invalid JSON syntax")
  except Exception as e:
    print(f"Error: {e}")


@mqtt.on_connect()
def connect(client: MQTTClient, flags: int, rc: int, properties: Any):
  print(f"=== MQTT CONNECT RESULT -> rc: {rc}, flags: {flags} ===")
  if rc == 0:
    print("Backend is successfully connected to broker!")
    client.subscribe("ips/coordinates/#")
  else:
    print(f"Connection failed with return code: {rc}")


async def publish_message(topic: str, message: str):
  if mqtt.client:
    mqtt.client.publish(topic, message)
  else:
    raise RuntimeError("MQTT client is not initialized")


@mqtt.on_disconnect()
def disconnect(client: MQTTClient, packet, exc=None):
  print("Disconnected")
  print(f"--- DISCONNECTED --- Exception: {exc}, Packet: {packet}")
