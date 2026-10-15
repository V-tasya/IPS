#include <Arduino.h>
#include "common/include/common.h"
#include "network/NetworkManager.h"
#include "mqtt/MQTTManager.h"

Logger &logger = Logger::init();
tag::NetworkManager &network = tag::NetworkManager::init(logger);
MacAddress mac = MacAddress(network.getMacAddress());
tag::MQTTManager &mqtt = tag::MQTTManager::init(logger, mac);

void setup()
{
    commonSetup(logger, network, mqtt);
}

void loop()
{
    commonLoop(logger, network, mqtt);
}