#include <Arduino.h>
#include "common/include/common.h"
#include "network/NetworkManager.h"

common::Logger &logger = common::Logger::init();
tag::NetworkManager &network = tag::NetworkManager::init(logger);
MacAddress mac = MacAddress(network.getMacAddress());
common::MQTTManager &mqtt = common::MQTTManager::init(logger, mac);

void setup()
{
    commonSetup(logger, network, mqtt);
}

void loop()
{
    commonLoop(logger, network, mqtt);
}