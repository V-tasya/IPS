#include <Arduino.h>
#include "common/include/common.h"
#include "network/NetworkManager.h"
#include "mqtt/MQTTManager.h"
#include "uwb/UWBManager.h"
#include "GTimer.h"

Logger &logger = Logger::init();
tag::NetworkManager &network = tag::NetworkManager::init(logger);
MacAddress mac = MacAddress(network.getMacAddress());
tag::MQTTManager &mqtt = tag::MQTTManager::init(logger, mac);
tag::UWBManager &uwb = tag::UWBManager::init(logger, mac);
GTimer<millis> telemetryTimer(5000, true, GTMode::Interval);

void setup()
{
    Serial.begin(115200);
    delay(1000);

    network.begin();
    mqtt.begin();
    uwb.begin();
}

void loop()
{
    uwb.tick();
    network.tick();

    if (network.isConnected())
    {
        mqtt.tick();
    }

    if (network.isConnected() && mqtt.isConnected())
    {
        // if (telemetryTimer.tick())
        // {
        //     mqtt.publishServiceTelemetry(ServiceTelemetryDTO(mac, millis(), "tag", "active", 1, 100));
        // }
    }
}
