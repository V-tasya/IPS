#include "common.h"

Logger *logger = nullptr;
NetworkManager *network = nullptr;
MacAddress *mac = nullptr;
MQTTManager *mqtt = nullptr;

void commonSetup()
{
    Serial.begin(115200);
    delay(1000);

    logger = &Logger::init();
    network = &NetworkManager::init(*logger);
    mac = &MacAddress::init(network->getMacAddress());
    mqtt = &MQTTManager::init(*logger, *mac);
    network->begin();
    mqtt->begin();
}

void commonLoop()
{
    network->tick();

    if (network->isConnected())
    {
        mqtt->tick();
    }
}