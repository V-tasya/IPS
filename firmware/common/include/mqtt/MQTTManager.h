#pragma once
#include <Arduino.h>
#include <WiFi.h>
#include <AsyncMqttClient.h>
#include <GSON.h>
#include <GTimer.h>
#include "TopicUtils.h"
#include "common/include/mqtt/MQTTTopics.h"
#include "common/include/logger/Logger.h"
#include "common/include/types/MacAddress.h"
#include "common/include/dto/ServiceTelemetryDTO.h"

#ifndef MQTT_SERVER
#define MQTT_SERVER "broker.mqtt-dashboard.com"
#endif

#ifndef MQTT_USERNAME
#define MQTT_USERNAME ""
#endif

#ifndef MQTT_PASSWORD
#define MQTT_PASSWORD ""
#endif

#ifndef MQTT_PORT
#define MQTT_PORT 1883
#endif

#ifndef MQTT_KEEPALIVE_SEC
#define MQTT_KEEPALIVE_SEC 15
#endif

#ifndef MQTT_RECONNECT_INTERVAL_MS
#define MQTT_RECONNECT_INTERVAL_MS 5000
#endif

namespace common
{

  class MQTTManager
  {
  public:
    virtual void begin();
    virtual void tick();
    static MQTTManager &init(Logger &logger, const MacAddress &mac);
    virtual ~MQTTManager() = default;
    
    bool isConnected();
    void publishServiceTelemetry(const ServiceTelemetryDTO &payload);
    
  protected:
    Logger &logger;
    const MacAddress &mac;

    // WiFiClient wifiClient;
    AsyncMqttClient mqttClient;
    String13 clientId;


    GTimer<millis> mqttReconnectTimer;
    
    MQTTManager(Logger &logger, const MacAddress &mac);

    virtual void subscribeToTopics();
    virtual void receiveCallback(char *topic, char *payload, size_t length);
  };
}