#include <Arduino.h>
#include "common/include/logger/Logger.h"
#include "common/include/network/NetworkManager.h"
#include "uwb/UWBManager.h"

Logger &logger = Logger::init();
common::NetworkManager &network = common::NetworkManager::init(logger);
MacAddress mac = MacAddress(network.getMacAddress());
anchor::UWBManager &uwb = anchor::UWBManager::init(logger, mac);

void setup()
{
    Serial.begin(115200);
    delay(1000);
    
    uwb.begin();
}

void loop()
{
    uwb.tick();
}

