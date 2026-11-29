#include "common/include/mqtt/MQTTManager.h"

namespace common
{
    MQTTManager &MQTTManager::init(Logger &logger, const MacAddress &mac)
    {
        static MQTTManager instance(logger, mac);
        return instance;
    }

    MQTTManager::MQTTManager(Logger &logger, const MacAddress &mac) : logger(logger),
                                                                      mac(mac),
                                                                      mqttClient(),
                                                                      clientId(mac.getEUI48Str()),
                                                                      mqttReconnectTimer(MQTT_RECONNECT_INTERVAL_MS, false, GTMode::Interval)
    {
    }

    void MQTTManager::begin()
    {
        logger.log(LOG_INFO, []() -> String128
                   { return F("(MQTTManager::begin) Initializing..."); });

        const char *user = (MQTT_USERNAME[0] != '\0') ? MQTT_USERNAME : nullptr;
        const char *pass = (MQTT_PASSWORD[0] != '\0') ? MQTT_PASSWORD : nullptr;

        mqttClient.setServer(MQTT_SERVER, MQTT_PORT);
        mqttClient.setCredentials(user, pass);
        mqttClient.setClientId(clientId);
        mqttClient.setKeepAlive(MQTT_KEEPALIVE_SEC);
        mqttClient.setMaxTopicLength(64);
        this->registerWillTelemetry();

        mqttClient.onMessage([this](char *topic, char *payload, AsyncMqttClientMessageProperties properties, size_t len, size_t index, size_t total)
                             {   
                                const Text currentTopic(topic ? topic : "");
                                const Text rawJson(payload ? payload : "", payload ? (int16_t)len : 0);
                                
                                logger.log(LOG_DEBUG, [currentTopic, rawJson, len]() -> String256
                                { 
                                    String256 buf;
                                    buf.add(F("(MQTTManager::onMessage) Received message from MQTT broker. Topic: '"));
                                    buf.add(currentTopic.c_str());
                                    buf.add(F("' Payload: '"));
                                    buf.add(rawJson.c_str());
                                    buf.add(F("' Length: "));
                                    buf.add(len);
                                    return buf; });
                                    
                                 receiveCallback(currentTopic, rawJson); });

        mqttClient.onConnect([this](bool sessionPresent)
                             {
                                logger.log(LOG_INFO, [this]()
                                { 
                                    String256 buf;
                                    buf.add(F("(MQTTManager::onConnect) Successfully connected to MQTT broker. Server: '"));
                                    buf.add(MQTT_SERVER);
                                    buf.add(F("' Port: "));
                                    buf.add(MQTT_PORT);
                                    return buf; });

                                    mqttReconnectTimer.stop();
                                    subscribeToTopics(); });

        mqttClient.onDisconnect([this](AsyncMqttClientDisconnectReason reason)
                                {
                                    logger.log(LOG_WARN, [reason]() -> String256
                                    { 
                                        String256 buf;
                                        buf.add(F("(MQTTManager::onDisconnect) Disconnected from MQTT broker. Reason: "));
                                        buf.add((uint8_t)reason);
                                        return buf; });

                                 mqttReconnectTimer.start(); });

        mqttReconnectTimer.start();
        mqttReconnectTimer.force();
    }

    void MQTTManager::tick()
    {
        if (mqttClient.connected())
        {
            return;
        }
        else
        {
            if (mqttReconnectTimer.tick())
            {
                logger.log(LOG_INFO, [this]()
                           { String256 buf;
                    buf.add(F("(MQTTManager::tick) Attempting to reconnect to MQTT broker. Server: '"));
                    buf.add(MQTT_SERVER);
                    buf.add(F("' Port: "));
                    buf.add(MQTT_PORT);
                    return buf; });

                mqttClient.connect();
            }
        }
    }

    void MQTTManager::subscribeToTopics()
    {
        return;
    }

    void MQTTManager::receiveCallback(const Text &topic, const Text &payload)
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

        const StringN<64> topic = utils::makeTopic(topics::BASE, payload.macAddress.getEUI48Str(), topics::SERVICE_TELEMETRY);

        logger.log(LOG_DEBUG, [&topic, &rawJson]() -> String256
                   { String256 buf;
            buf.add(F("(MQTTManager::publishServiceTelemetry) Publishing to topic: '"));
            buf.add(topic);
            buf.add(F("' Payload: '"));
            buf.add(rawJson.buf(), rawJson.length());
            buf.add(F("'"));
            return buf; });

        mqttClient.publish(topic.c_str(), 0, false, rawJson.buf(), rawJson.length());
    }

    void MQTTManager::registerWillTelemetry()
    {
        logger.log(LOG_DEBUG, []() -> String128
                   { return F("(MQTTManager::registerWillTelemetry) Registering will telemetry payload..."); });

        willPayload('{');
        willPayload[F("mac")] = mac.getEUI48Str();
        willPayload[F("ts")] = 0;
        willPayload[F("type")] = DEVICE_TYPE;
        willPayload[F("bat")] = 0;
        willPayload[F("st")] = F("inactive");
        willPayload('}');
        
        willTopic = utils::makeTopic(topics::BASE, mac.getEUI48Str(), topics::SERVICE_TELEMETRY);
        mqttClient.setWill(willTopic.c_str(), 0, false, willPayload.buf(), willPayload.length());
    }
}