#pragma once
#include <Arduino.h>
#include <PubSubClient.h>
#include <GTimer.h>
#include "logger/Logger.h"
#include <types/MacAddress.h>


#if defined(ESP8266) // TODO: remove defined (ESP8266) when ESP32 is supported
#include <ESP8266WiFi.h>
#elif defined(ESP32)
#include <WiFi.h>
#endif

#ifndef MQTT_SERVER
#define MQTT_SERVER "broker.mqtt-dashboard.com"
#endif

#ifndef MQTT_PORT
#define MQTT_PORT 1883
#endif

#ifndef MQTT_BUFFER_SIZE
#define MQTT_BUFFER_SIZE 256
#endif

#ifndef MQTT_KEEPALIVE
#define MQTT_KEEPALIVE 15
#endif

#ifndef MQTT_SOCKET_TIMEOUT
#define MQTT_SOCKET_TIMEOUT 5
#endif

#ifndef MQTT_RECONNECT_INTERVAL
#define MQTT_RECONNECT_INTERVAL 5000
#endif

class MQTTManager
{
public:
  static MQTTManager &init(Logger &logger, const MacAddress &mac);
  void begin();
  void tick();

private:
  Logger &logger;
  const MacAddress &mac;

  WiFiClient wifiClient;
  PubSubClient mqttClient;

  GTimer<millis> mqttReconnectTimer;

  MQTTManager() = delete;
  MQTTManager(Logger &logger, const MacAddress &mac);
};