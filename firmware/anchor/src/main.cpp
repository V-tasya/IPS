#include <Arduino.h>
#include "common/include/common.h"
#include "GTimer.h"

Logger &logger = Logger::init();
common::NetworkManager &network = common::NetworkManager::init(logger);
MacAddress mac = MacAddress(network.getMacAddress());
common::MQTTManager &mqtt = common::MQTTManager::init(logger, mac);
GTimer<millis> telemetryTimer(5000, true, GTMode::Interval);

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