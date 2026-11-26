#pragma once
#include <Arduino.h>
#include <AsyncMqttClient.h>
#include <GSON.h>
#include <GTimer.h>
#include "TopicUtils.h"
#include "StackUtils.h"
#include "common/include/mqtt/MQTTTopics.h"
#include "common/include/logger/Logger.h"
#include "common/include/types/MacAddress.h"
#include "common/include/dto/ServiceTelemetryDTO.h"

#ifndef MQTT_SERVER
#error "MQTT_SERVER must be defined in platformio.ini"
#endif

#ifndef MQTT_USERNAME
#error "MQTT_USERNAME must be defined in platformio.ini"
#endif

#ifndef MQTT_PASSWORD
#error "MQTT_PASSWORD must be defined in platformio.ini"
#endif

#ifndef MQTT_PORT
#error "MQTT_PORT must be defined in platformio.ini"
#endif

#ifndef MQTT_KEEPALIVE_SEC
#error "MQTT_KEEPALIVE_SEC must be defined in platformio.ini"
#endif

#ifndef MQTT_RECONNECT_INTERVAL_MS
#error "MQTT_RECONNECT_INTERVAL_MS must be defined in platformio.ini"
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

    AsyncMqttClient mqttClient;
    String13 clientId;

    GTimer<millis> mqttReconnectTimer;

    MQTTManager(Logger &logger, const MacAddress &mac);

    virtual void subscribeToTopics();
    virtual void receiveCallback(const Text &topic, const Text &payload);

  private:
    StringN<64> willTopic;
    gson::Str willPayload;

    void registerWillTelemetry();
  };
}