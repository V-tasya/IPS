#include "mqtt/MQTTManager.h"

namespace tag
{
    MQTTManager &MQTTManager::init(Logger &logger, const MacAddress &mac)
    {
        static MQTTManager instance(logger, mac);
        return instance;
    }

    MQTTManager::MQTTManager(Logger &logger, const MacAddress &mac) : common::MQTTManager(logger, mac)
    {
    }

    void MQTTManager::begin()
    {
        common::MQTTManager::begin();

        mqttClient.setCallback([this](char *topic, uint8_t *payload, unsigned int length)
                               { receiveCallback(topic, payload, length); });

        logger.log(LOG_INFO, []()
                   { return F("(MQTTManager::begin) initialized."); });
    }

    void MQTTManager::receiveCallback(char *topic, uint8_t *payload, unsigned int length)
    {
        Text rawJson = Text(payload, length);

        logger.log(LOG_DEBUG, [topic, &rawJson]()
                   { String256 buf;
            buf += F("(MQTTManager::receiveCallback) Received message on topic: '");
            buf += topic;
            buf += F("' Payload: ");
            buf += rawJson.c_str();
            return buf; });
    }

    void MQTTManager::publishScanSnapshotTelemetry(const ScanSnapshotTelemetryDTO &payload)
    {
        logger.log(LOG_DEBUG, []()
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

        StringN<64> topic;
        topic += F("ips/v1/tag/");
        topic += mac.getEUI48Str();
        topic += F("/telemetry/scan");

        logger.log(LOG_DEBUG, [&topic, &rawJsonStr]()
                   { String256 buf;
            buf += F("(MQTTManager::publishScanSnapshotTelemetry) Publishing to topic: '");
            buf += topic;
            buf += F("' Payload: '");
            buf += rawJsonStr.c_str();
            buf += F("'");
            return buf; });

        mqttClient.publish(topic.c_str(), rawJsonStr.c_str(), true);
    }

    void MQTTManager::publishUWBRealtimeTelemetry(const UWBRealtimeTelemetryDTO &payload)
    {
        logger.log(LOG_DEBUG, []()
                   { return F("(MQTTManager::publishUWBRealtimeTelemetry) Publishing UWB-realtime-telemetry payload to MQTT broker..."); });

        gson::Str rawJson;
        rawJson('{');
        rawJson[F("mac")] = payload.macAddress.getEUI48Str();
        rawJson[F("ts")] = payload.timestamp;
        rawJson[F("uwb")]('{');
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
        rawJson('}');

        const Text rawJsonStr = rawJson;

        StringN<64> topic;
        topic += F("ips/v1/tag/");
        topic += mac.getEUI48Str();
        topic += F("/telemetry/uwb-realtime");

        logger.log(LOG_DEBUG, [&topic, &rawJsonStr]()
                   { String256 buf;
            buf += F("(MQTTManager::publishUWBRealtimeTelemetry) Publishing to topic: '");
            buf += topic;
            buf += F("' Payload: '");
            buf += rawJsonStr.c_str();
            buf += F("'");
            return buf; });

        mqttClient.publish(topic.c_str(), rawJsonStr.c_str(), true);
    }

    void MQTTManager::publishUWBSnapshotTelemetry(const UWBSnapshotTelemetryDTO &payload)
    {
        logger.log(LOG_DEBUG, []()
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

        StringN<64> topic;
        topic += F("ips/v1/tag/");
        topic += mac.getEUI48Str();
        topic += F("/telemetry/uwb");

        logger.log(LOG_DEBUG, [&topic, &rawJsonStr]()
                   { String256 buf;
            buf += F("(MQTTManager::publishUWBSnapshotTelemetry) Publishing to topic: '");
            buf += topic;
            buf += F("' Payload: '");
            buf += rawJsonStr.c_str();
            buf += F("'");
            return buf; });

        mqttClient.publish(topic.c_str(), rawJsonStr.c_str(), true);
    }

    void MQTTManager::publishUWBScanSnapshotTelemetry(const UWBScanSnapshotTelemetryDTO &payload)
    {
        logger.log(LOG_DEBUG, []()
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

        StringN<64> topic;
        topic += F("ips/v1/tag/");
        topic += mac.getEUI48Str();
        topic += F("/telemetry/uwb-scan");

        logger.log(LOG_DEBUG, [&topic, &rawJsonStr]()
                   { String256 buf;
            buf += F("(MQTTManager::publishUWBScanSnapshotTelemetry) Publishing to topic: '");
            buf += topic;
            buf += F("' Payload: '");
            buf += rawJsonStr.c_str();
            buf += F("'");
            return buf; });

        mqttClient.publish(topic.c_str(), rawJsonStr.c_str(), true);
    }

}