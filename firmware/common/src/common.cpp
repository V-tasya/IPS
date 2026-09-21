#include "common.h"

Logger &logger = Logger::init();
NetworkManager &network = NetworkManager::init(logger);
MacAddress &mac = MacAddress::init(network.getMacAddress());
MQTTManager &mqtt = MQTTManager::init(logger, mac);

void commonSetup()
{
    Serial.begin(115200);
    delay(1000);
    
    network.begin();
    mqtt.begin();
}

void commonLoop()
{
    network.tick();

    if (network.isConnected())
    {
        mqtt.tick();
    }
}