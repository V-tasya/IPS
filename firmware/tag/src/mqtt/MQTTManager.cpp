#include "mqtt/MQTTManager.h"

namespace tag
{
    MQTTManager &MQTTManager::init(Logger &logger, const MacAddress &mac)
    {
        static MQTTManager instance(logger, mac);
        return instance;
    }

    MQTTManager::MQTTManager(Logger &logger, const MacAddress &mac) : common::MQTTManager(logger, mac),
                                                                      scanConfigCallback(nullptr),
                                                                      scanCmdCallback(nullptr)
    {
    }

    void MQTTManager::begin()
    {
        common::MQTTManager::begin();

        logger.log(LOG_INFO, []() -> String128
                   { return F("(MQTTManager::begin) initialized."); });
    }

    void MQTTManager::subscribeToTopics()
    {
        const StringN<64> topic = common::utils::makeTopic(topics::BASE, mac.getEUI48Str(), "#");
        mqttClient.subscribe(topic.c_str(), 0);
    }

    void MQTTManager::receiveCallback(char *topic, char *payload, size_t length)
    {
        const Text currentTopic(topic);
        const Text rawJson(payload, length);

        logger.log(LOG_DEBUG, [&currentTopic, &rawJson]() -> String256
                   {
        String256 buf;
        buf.add(F("(MQTTManager::receiveCallback) Received message on topic: '"));
        buf.add(currentTopic.c_str());
        buf.add(F("' Payload: "));
        buf.add(rawJson.c_str());
        return buf; });

        if (currentTopic.hash() == common::utils::makeTopic(topics::BASE, mac.getEUI48Str(), topics::SCAN_CONFIG).hash())
        {
            processScanConfig(rawJson);
        }
        else if (currentTopic.hash() == common::utils::makeTopic(topics::BASE, mac.getEUI48Str(), topics::SCAN_CMD).hash())
        {
            processScanCmd(rawJson);
        }
        else
        {
            return;
        }
    }

    void MQTTManager::processScanConfig(const Text &rawJson)
    {
        logger.log(LOG_INFO, []() -> String128
                   { return F("(MQTTManager::processScanConfig) Received scan config message."); });

        gson::Parser parser;
        parser.parse(rawJson);

        if (parser.hasError())
        {
            logger.log(LOG_ERROR, [&parser]() -> String256
                       {
            String256 buf;
            buf.add(F("(MQTTManager::processScanConfig) JSON parse error at index "));
            buf.add(parser.errorIndex());
            buf.add(F(": "));
            buf.add(parser.readError());
            return buf; });
            return;
        }

        const gson::Entry &netArray = parser.get(F("net"));
        if (!netArray.valid() || netArray.type() != gson::Type::Array || netArray.length() == 0)
        {
            logger.log(LOG_WARN, []() -> String128
                       { return F("(MQTTManager::processScanConfig) Field 'net' is invalid, missing or empty."); });
            return;
        }

        for (int i = 0; i < netArray.length(); ++i)
        {
            const gson::Entry &item = netArray[i];
            if (!item.valid() || item.type() != gson::Type::Object)
            {
                continue;
            }

            const gson::Entry &macEntry = item[F("mac")];
            const gson::Entry &channelEntry = item[F("channel")];

            if (!macEntry.valid() || !channelEntry.valid())
            {
                logger.log(LOG_WARN, [i]() -> String64
                           {
                String64 buf;
                buf.add(F("(MQTTManager::processScanConfig) Missing 'mac' or 'channel' at index "));
                buf.add(i);
                return buf; });
                continue;
            }

            const MacAddress macAddress(macEntry.value().str());
            const uint8_t channel = static_cast<uint8_t>(channelEntry.value().toInt());

            if (scanConfigCallback)
            {
                const ScanConfigDTO config(macAddress, channel);
                scanConfigCallback(config);
            }

            logger.log(LOG_DEBUG, [&macAddress, channel]() -> String128
                       {
            String128 buf;
            buf.add(F("(MQTTManager::processScanConfig) Processed config - MAC: "));
            buf.add(macAddress.getEUI48Str());
            buf.add(F(", Channel: "));
            buf.add(channel);
            return buf; });
        }
    }

    void MQTTManager::processScanCmd(const Text &rawJson)
    {
        logger.log(LOG_INFO, []() -> String128
                   { return F("(MQTTManager::processScanCmd) Received scan command message."); });

        if (scanCmdCallback)
        {
            scanCmdCallback();
        }
    }

    void MQTTManager::publishScanSnapshotTelemetry(const ScanSnapshotTelemetryDTO &payload)
    {
        logger.log(LOG_DEBUG, []() -> String128
                   { return F("(MQTTManager::publishScanSnapshotTelemetry) Publishing scan-snapshot-telemetry payload to MQTT broker..."); });

        gson::Str rawJson;
        rawJson('{');
        rawJson[F("mac")] = payload.macAddress.getEUI48Str();
        rawJson[F("ts")] = payload.timestamp;
        rawJson[F("scans")]('[');
        for (size_t i = 0; i < payload.scans.size(); ++i)
        {
            const WiFiNetworkDTO &scan = payload.scans[i];
            rawJson('{');
            rawJson[F("ssid")] = scan.ssid;
            rawJson[F("rssi")] = scan.rssi;
            rawJson[F("channel")] = scan.channel;
            rawJson[F("mac")] = scan.macAddress.getEUI48Str();
            rawJson('}');
            if (i < payload.scans.size() - 1)
            {
                rawJson(',');
            }
        }
        rawJson(']');
        rawJson('}');

        const Text rawJsonStr = rawJson;

        const StringN<64> topic = common::utils::makeTopic(topics::BASE, mac.getEUI48Str(), topics::SCAN_SNAPSHOT_TELEMETRY);

        logger.log(LOG_DEBUG, [&topic, &rawJsonStr]() -> String256
                   { String256 buf;
            buf.add(F("(MQTTManager::publishScanSnapshotTelemetry) Publishing to topic: '"));
            buf.add(topic);
            buf.add(F("' Payload: '"));
            buf.add(rawJsonStr.c_str());
            buf.add(F("'"));
            return buf; });

        mqttClient.publish(topic.c_str(), 0, false, rawJsonStr.c_str(), rawJsonStr.length());
    }

    void MQTTManager::publishUWBRealtimeTelemetry(const UWBRealtimeTelemetryDTO &payload)
    {
        logger.log(LOG_DEBUG, []() -> String128
                   { return F("(MQTTManager::publishUWBRealtimeTelemetry) Publishing UWB-realtime-telemetry payload to MQTT broker..."); });

        gson::Str rawJson;
        rawJson('{');
        rawJson[F("mac")] = payload.macAddress.getEUI48Str();
        rawJson[F("ts")] = payload.timestamp;
        rawJson[F("anc")]('[');

        for (size_t i = 0; i < payload.anchors.size(); ++i)
        {
            const UWBAnchorMeasurementDTO &measurement = payload.anchors[i];
            rawJson('{');
            rawJson[F("mac")] = measurement.macAddress.getEUI48Str();
            rawJson[F("dist")] = measurement.distance;
            rawJson[F("rssi")] = measurement.rssi;
            rawJson[F("fpp")] = measurement.fpp;
            rawJson('}');
            if (i + 1 < payload.anchors.size())
            {
                rawJson(',');
            }
        }

        rawJson(']');
        rawJson('}');

        const Text rawJsonStr = rawJson;

        const StringN<64> topic = common::utils::makeTopic(topics::BASE, mac.getEUI48Str(), topics::UWB_REALTIME_TELEMETRY);

        logger.log(LOG_DEBUG, [&topic, &rawJsonStr]() -> String256
                   { String256 buf;
            buf.add(F("(MQTTManager::publishUWBRealtimeTelemetry) Publishing to topic: '"));
            buf.add(topic);
            buf.add(F("' Payload: '"));
            buf.add(rawJsonStr.c_str());
            buf.add(F("'"));
            return buf; });

        mqttClient.publish(topic.c_str(), 0, false, rawJsonStr.c_str(), rawJsonStr.length());
    }

    void MQTTManager::publishUWBSnapshotTelemetry(const UWBSnapshotTelemetryDTO &payload)
    {
        logger.log(LOG_DEBUG, []() -> String128
                   { return F("(MQTTManager::publishUWBSnapshotTelemetry) Publishing UWB-snapshot-telemetry payload to MQTT broker..."); });

        gson::Str rawJson;
        rawJson('{');
        rawJson[F("mac")] = payload.macAddress.getEUI48Str();
        rawJson[F("ts")] = payload.timestamp;
        rawJson[F("uwb")]('[');

        for (size_t i = 0; i < payload.uwb.size(); ++i)
        {
            const UWBScanSnapshotItemDTO &snapshot = payload.uwb[i];
            rawJson('{');
            rawJson[F("dt")] = snapshot.deltaTime;
            rawJson[F("anc")]('[');

            for (size_t j = 0; j < snapshot.anchors.size(); ++j)
            {
                const UWBAnchorMeasurementDTO &measurement = snapshot.anchors[j];
                rawJson('{');
                rawJson[F("mac")] = measurement.macAddress.getEUI48Str();
                rawJson[F("dist")] = measurement.distance;
                rawJson[F("rssi")] = measurement.rssi;
                rawJson[F("fpp")] = measurement.fpp;
                rawJson('}');
                if (j + 1 < snapshot.anchors.size())
                {
                    rawJson(',');
                }
            }

            rawJson(']');
            rawJson('}');
            if (i + 1 < payload.uwb.size())
            {
                rawJson(',');
            }
        }

        rawJson(']');
        rawJson('}');

        const Text rawJsonStr = rawJson;

        const StringN<64> topic = common::utils::makeTopic(topics::BASE, mac.getEUI48Str(), topics::UWB_SNAPSHOT_TELEMETRY);

        logger.log(LOG_DEBUG, [&topic, &rawJsonStr]() -> String256
                   { String256 buf;
            buf.add(F("(MQTTManager::publishUWBSnapshotTelemetry) Publishing to topic: '"));
            buf.add(topic);
            buf.add(F("' Payload: '"));
            buf.add(rawJsonStr.c_str());
            buf.add(F("'"));
            return buf; });

        mqttClient.publish(topic.c_str(), 0, false, rawJsonStr.c_str(), rawJsonStr.length());
    }

    void MQTTManager::publishUWBScanSnapshotTelemetry(const UWBScanSnapshotTelemetryDTO &payload)
    {
        logger.log(LOG_DEBUG, []() -> String128
                   { return F("(MQTTManager::publishUWBScanSnapshotTelemetry) Publishing UWB-scan-snapshot-telemetry payload to MQTT broker..."); });

        gson::Str rawJson;
        rawJson('{');
        rawJson[F("mac")] = payload.macAddress.getEUI48Str();
        rawJson[F("ts")] = payload.timestamp;

        rawJson[F("uwb")]('[');
        for (size_t i = 0; i < payload.uwb.size(); ++i)
        {
            const UWBScanSnapshotItemDTO &snapshot = payload.uwb[i];
            rawJson('{');
            rawJson[F("dt")] = snapshot.deltaTime;
            rawJson[F("anc")]('[');

            for (size_t j = 0; j < snapshot.anchors.size(); ++j)
            {
                const UWBAnchorMeasurementDTO &measurement = snapshot.anchors[j];
                rawJson('{');
                rawJson[F("mac")] = measurement.macAddress.getEUI48Str();
                rawJson[F("dist")] = measurement.distance;
                rawJson[F("rssi")] = measurement.rssi;
                rawJson[F("fpp")] = measurement.fpp;
                rawJson('}');
                if (j + 1 < snapshot.anchors.size())
                {
                    rawJson(',');
                }
            }

            rawJson(']');
            rawJson('}');
            if (i + 1 < payload.uwb.size())
            {
                rawJson(',');
            }
        }
        rawJson(']');

        rawJson[F("scans")]('[');
        for (size_t i = 0; i < payload.scans.size(); ++i)
        {
            const WiFiScanSnapshotItemDTO &snapshot = payload.scans[i];
            rawJson('{');
            rawJson[F("dt")] = snapshot.deltaTime;
            rawJson[F("type")] = F("wifi");
            rawJson[F("net")]('[');

            for (size_t j = 0; j < snapshot.networks.size(); ++j)
            {
                const WiFiNetworkDTO &network = snapshot.networks[j];
                rawJson('{');
                rawJson[F("mac")] = network.macAddress.getEUI48Str();
                rawJson[F("ssid")] = network.ssid;
                rawJson[F("channel")] = network.channel;
                rawJson[F("rssi")] = network.rssi;
                rawJson('}');
                if (j + 1 < snapshot.networks.size())
                {
                    rawJson(',');
                }
            }

            rawJson(']');
            rawJson('}');
            if (i + 1 < payload.scans.size())
            {
                rawJson(',');
            }
        }
        rawJson(']');
        rawJson('}');

        const Text rawJsonStr = rawJson;

        const StringN<64> topic = common::utils::makeTopic(topics::BASE, mac.getEUI48Str(), topics::UWB_SCAN_SNAPSHOT_TELEMETRY);

        logger.log(LOG_DEBUG, [&topic, &rawJsonStr]() -> String256
                   { String256 buf;
            buf.add(F("(MQTTManager::publishUWBScanSnapshotTelemetry) Publishing to topic: '"));
            buf.add(topic);
            buf.add(F("' Payload: '"));
            buf.add(rawJsonStr.c_str());
            buf.add(F("'"));
            return buf; });

        mqttClient.publish(topic.c_str(), 0, false, rawJsonStr.c_str(), rawJsonStr.length());
    }

    void MQTTManager::setScanConfigCallback(std::function<void(const ScanConfigDTO &)> callback)
    {
        scanConfigCallback = callback;
    }
}