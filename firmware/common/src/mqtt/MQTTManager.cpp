#include "common/include/mqtt/MQTTManager.h"

namespace common
{
    MQTTManager &MQTTManager::init(Logger &logger, const MacAddress &mac)
    {
        static MQTTManager instance(logger, mac);
        return instance;
    }

    MQTTManager::MQTTManager(Logger &logger, const MacAddress &mac) : logger(logger), mac(mac), mqttClient(wifiClient), mqttReconnectTimer(MQTT_RECONNECT_INTERVAL, false, GTMode::Interval)
    {
    }

    void MQTTManager::begin()
    {
        logger.log(LOG_INFO, [this]()
                   { return F("(MQTTManager::begin) Initializing..."); });

        mqttClient.setServer(MQTT_SERVER, MQTT_PORT);
        mqttClient.setBufferSize(MQTT_BUFFER_SIZE);
        mqttClient.setSocketTimeout(MQTT_SOCKET_TIMEOUT);
        mqttClient.setKeepAlive(MQTT_KEEPALIVE);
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
                logger.log(LOG_WARN, [this]()
                           { String256 buf;
                        buf += F("(MQTTManager::tick) MQTT not connected. Attempting to reconnect to MQTT broker. Server: '");
                        buf += MQTT_SERVER;
                        buf += F("' Port: ");
                        buf += MQTT_PORT;
                        return buf; });

                mqttReconnectTimer.start();
                mqttReconnectTimer.force();
            }

            if (mqttReconnectTimer.tick())
            {
                if (mqttClient.connect(mac.getMacAddressStr()))
                {
                    mqttReconnectTimer.stop();

                    // mqttClient.subscribe(mac.getMacStr());

                    logger.log(LOG_INFO, [this]()
                               { String256 buf;
                    buf += F("(MQTTManager::tick) Successfully connected to MQTT broker. Server: '");
                    buf += MQTT_SERVER;
                    buf += F("' Port: ");
                    buf += MQTT_PORT;
                    return buf; });
                }
                else
                {
                    logger.log(LOG_WARN, [this]()
                               { String256 buf;
                    buf += F("(MQTTManager::tick) Failed to connect to MQTT broker. Server: '");
                    buf += MQTT_SERVER;
                    buf += F("' Port: ");
                    buf += MQTT_PORT;
                    buf += F("' State: ");
                    buf += mqttClient.state();
                    return buf; });
                }
            }
        }
    }
}