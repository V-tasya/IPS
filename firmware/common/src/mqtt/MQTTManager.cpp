#include "mqtt/MQTTManager.h"

MQTTManager &MQTTManager::init(Logger &logger, const MacAddress &mac)
{
    static MQTTManager instance(logger, mac);
    return instance;
}

MQTTManager::MQTTManager(Logger &logger, const MacAddress &mac) : logger(logger), mac(mac), mqttClient(wifiClient), mqttReconnectTimer(MQTT_RECONNECT_INTERVAL)
{
}
void MQTTManager::begin()
{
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
            mqttReconnectTimer.start();
        }

        if (mqttReconnectTimer.tick() && mqttClient.connect(mac.getMac()))
        {
            mqttReconnectTimer.stop();
            // mqttClient.subscribe("inTopic");
        }
    }
}