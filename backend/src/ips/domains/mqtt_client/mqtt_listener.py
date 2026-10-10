import json
from typing import Any

from domains.mqtt_client.income_schemas import (
  ServiceTelemetrySchema,
  UwbScanTelemetrySchema,
  UwbTelemetrySchema,
)
from fastapi_mqtt import FastAPIMQTT, MQTTConfig
from gmqtt import Client as MQTTClient

# check the right host ( ex."broker.mqtt-dashboard.com")
mqtt_config = MQTTConfig(host="localhost", port=1883, keepalive=60)
mqtt = FastAPIMQTT(config=mqtt_config)


@mqtt.on_message()
async def message(client: MQTTClient, topic, payload, qos):

  try:
    data = json.loads(payload.decode())
    print(f"Got the data {topic}: {data}")

    if "st" in data:
      validated_data = ServiceTelemetrySchema(**data)
      print("Telemetry:", validated_data)
      # await telemetry_service.save_service_telemetry(validated_data)

    elif "scans" in data:
      validated_data = UwbScanTelemetrySchema(**data)
      print("Scans:", validated_data)
      # await telemetry_service.save_uwb_scan_telemetry(validated_data)

    elif "uwb" in data:
      validated_data = UwbTelemetrySchema(**data)
      print("UWB:", validated_data)
      # await telemetry_service.save_uwb_telemetry(validated_data)

    else:
      print("Unrecognise format")

  except json.JSONDecodeError:
    print("Error: Unvalid json")
  except Exception as e:
    print(f"Error: {e}")


@mqtt.on_connect()
def connect(client: MQTTClient, flags: int, rc: int, properties: Any):
  print("Backend is connected to broker!")
  mqtt.client.subscribe("ips/coordinates/#")


@mqtt.on_disconnect()
def disconnect(client: MQTTClient, packet, exc=None):
  print("Disconnected")
