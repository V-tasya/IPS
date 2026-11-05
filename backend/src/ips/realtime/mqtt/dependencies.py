from typing import Annotated

from fastapi import Depends
from starlette.requests import HTTPConnection

from ips.realtime.mqtt.client import MqttClient
from ips.realtime.mqtt.publisher import MqttPublisher


def get_mqtt_client(connection: HTTPConnection) -> MqttClient:
  return connection.state.mqtt


def get_mqtt_publisher(connection: HTTPConnection) -> MqttPublisher:
  return connection.state.mqtt_publisher


MqttClientDep = Annotated[MqttClient, Depends(get_mqtt_client)]
MqttPublisherDep = Annotated[MqttPublisher, Depends(get_mqtt_publisher)]
