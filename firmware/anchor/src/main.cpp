#include <Arduino.h>
#include "common/include/led/LedManager.h"
#include "common/include/logger/Logger.h"
#include "common/include/network/NetworkManager.h"
#include "common/include/mqtt/MQTTManager.h"
#include "uwb/UWBManager.h"

Logger &logger = Logger::init();
common::LedManager &led = common::LedManager::init(logger);
common::NetworkManager &network = common::NetworkManager::init(logger);
MacAddress mac = MacAddress(network.getMacAddress());
common::MQTTManager &mqtt = common::MQTTManager::init(logger, mac);
anchor::UWBManager &uwb = anchor::UWBManager::init(logger, mac);

void setup()
{
    Serial.begin(115200);
    delay(1000);

    uwb.begin();
    network.begin();
    mqtt.begin();
}

void loop()
{

    uwb.tick();
    network.tick();

    if (network.isConnected())
    {
        mqtt.tick();
    }
}
