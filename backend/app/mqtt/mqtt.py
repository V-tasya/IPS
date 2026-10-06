import json
from fastapi_mqtt import FastAPIMQTT, MQTTConfig
from typing import Any
from gmqtt import Client as MQTTClient

mqtt_config = MQTTConfig(host="localhost", port=1883, keepalive=60)
mqtt = FastAPIMQTT(config=mqtt_config)

@mqtt.on_message()
async def message(client: MQTTClient, topic, payload, qos):

    try:
        data = json.loads(payload.decode())
        print(f"Got the data {topic}: {data}")

    except json.JSONDecodeError:
        print("Error!")

@mqtt.on_connect()
def connect(client: MQTTClient, flags: int, rc: int, properties: Any):
    print("Backend is connected to broker!")
    mqtt.client.subscribe("ips/coordinates/#")

@mqtt.on_disconnect()
def disconnect(client: MQTTClient, packet, exc=None):
    print("Disconnected")