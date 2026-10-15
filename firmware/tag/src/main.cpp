#include <Arduino.h>
#include "common/include/common.h"
#include "network/NetworkManager.h"
#include "mqtt/MQTTManager.h"
#include "GTimer.h"

Logger &logger = Logger::init();
tag::NetworkManager &network = tag::NetworkManager::init(logger);
MacAddress mac = MacAddress(network.getMacAddress());
tag::MQTTManager &mqtt = tag::MQTTManager::init(logger, mac);
GTimer<millis> telemetryTimer(1000, true, GTMode::Interval);

void setup()
{
    commonSetup(logger, network, mqtt);
}

void loop()
{
    commonLoop(logger, network, mqtt);
    if (network.isConnected() && mqtt.isConnected())
    {
        if (telemetryTimer.tick())
        {
            mqtt.publishServiceTelemetry(ServiceTelemetryDTO(mac, millis(), "tag", "active", 1, 100));
        }
    }
}