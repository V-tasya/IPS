#include "common/include/mqtt/MQTTManager.h"

namespace common
{
    MQTTManager &MQTTManager::init(Logger &logger, const MacAddress &mac)
    {
        static MQTTManager instance(logger, mac);
        return instance;
    }

    MQTTManager::MQTTManager(Logger &logger, const MacAddress &mac) : logger(logger), mac(mac), mqttClient(wifiClient), mqttReconnectTimer(MQTT_RECONNECT_INTERVAL_MS, false, GTMode::Interval)
    {
    }

    void MQTTManager::begin()
    {
        logger.log(LOG_INFO, []() -> String128
                   { return F("(MQTTManager::begin) Initializing..."); });

        mqttClient.setServer(MQTT_SERVER, MQTT_PORT);
        mqttClient.setBufferSize(MQTT_BUFFER_SIZE);
        mqttClient.setSocketTimeout(MQTT_SOCKET_TIMEOUT_SEC);
        mqttClient.setKeepAlive(MQTT_KEEPALIVE_SEC);
        mqttClient.setCallback([this](char *topic, uint8_t *payload, unsigned int length)
                               { receiveCallback(topic, payload, length); });
    }

    void MQTTManager::tick()
    {
        if (mqttClient.connected())
        {
            mqttClient.loop();
        }
        else
        {
            if (!mqttReconnectTimer.running())
            {
                logger.log(LOG_WARN, [this]() -> String256
                           { String256 buf;
                        buf.add(F("(MQTTManager::tick) MQTT not connected. Attempting to reconnect to MQTT broker. Server: '"));
                        buf.add(MQTT_SERVER);
                        buf.add(F("' Port: "));
                        buf.add(MQTT_PORT);
                        return buf; });

                mqttReconnectTimer.start();
                mqttReconnectTimer.force();
            }

            if (mqttReconnectTimer.tick())
            {
                const char *user = (MQTT_USERNAME[0] != '\0') ? MQTT_USERNAME : NULL;
                const char *pass = (MQTT_PASSWORD[0] != '\0') ? MQTT_PASSWORD : NULL;
                auto clientId = mac.getEUI48Str();

                if (mqttClient.connect(clientId, user, pass))
                {
                    mqttReconnectTimer.stop();
                    subscribeToTopics();

                    logger.log(LOG_INFO, [this]() -> String256
                               { String256 buf;
                    buf.add(F("(MQTTManager::tick) Successfully connected to MQTT broker. Server: '"));
                    buf.add(MQTT_SERVER);
                    buf.add(F("' Port: "));
                    buf.add(MQTT_PORT);
                    return buf; });
                }
                else
                {
                    logger.log(LOG_WARN, [this]() -> String256
                               { String256 buf;
                    buf.add(F("(MQTTManager::tick) Failed to connect to MQTT broker. Server: '"));
                    buf.add(MQTT_SERVER);
                    buf.add(F("' Port: "));
                    buf.add(MQTT_PORT);
                    buf.add(F("' State: "));
                    buf.add(mqttClient.state());
                    return buf; });
                }
            }
        }
    }

    void MQTTManager::subscribeToTopics()
    {
        return;
    }

    void MQTTManager::receiveCallback(char * , uint8_t *payload, unsigned int length)
    {
        return;
    }

    bool MQTTManager::isConnected()
    {
        return mqttClient.connected();
    }

    void MQTTManager::publishServiceTelemetry(const ServiceTelemetryDTO &payload)
    {
        logger.log(LOG_DEBUG, []() -> String128
                   { return F("(MQTTManager::publishServiceTelemetry) Publishing service-telemetry payload to MQTT broker..."); });

        gson::Str rawJson;
        rawJson('{');
        rawJson[F("mac")] = payload.macAddress.getEUI48Str();
        rawJson[F("ts")] = payload.timestamp;
        rawJson[F("type")] = payload.type;
        rawJson[F("st")] = payload.status;
        // rawJson[F("error")] = payload.errorCode; //TODO: add error code to schema
        rawJson[F("bat")] = payload.batteryLevel;
        rawJson('}');

        const Text rawJsonStr = rawJson;

        const StringN<64> topic = utils::makeTopic(topics::BASE, payload.macAddress.getEUI48Str(), topics::SERVICE_TELEMETRY);

        logger.log(LOG_DEBUG, [&topic, &rawJsonStr]() -> String256
                   { String256 buf;
            buf.add(F("(MQTTManager::publishServiceTelemetry) Publishing to topic: '"));
            buf.add(topic);
            buf.add(F("' Payload: '"));
            buf.add(rawJsonStr.c_str());
            buf.add(F("'"));
            return buf; });

        mqttClient.publish(topic.c_str(), rawJsonStr.c_str(), false);
    }
}