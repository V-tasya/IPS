#include <Arduino.h>
#include "common/include/common.h"
#include "network/NetworkManager.h"

common::Logger &logger = common::Logger::init();
tag::NetworkManager &network = tag::NetworkManager::init(logger);
common::MacAddress &mac = common::MacAddress::init(network.getMacAddress());
common::MQTTManager &mqtt = common::MQTTManager::init(logger, mac);

void setup() {
    commonSetup(logger, network, mac, mqtt);
}

void loop() {
    commonLoop(logger, network, mac, mqtt);
}