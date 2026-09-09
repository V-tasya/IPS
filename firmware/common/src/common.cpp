#include "common.h"

Logger &logger = Logger::init();
NetworkManager &network = NetworkManager::init(logger);

void commonSetup()
{
    Serial.begin(115200);
    delay(1000);
    
    network.begin();
}

void commonLoop()
{
    network.tick();

    if (network.isConnected())
    {
    }
    else
    {
    }
}