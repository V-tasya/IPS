#include "common/include/common.h"
namespace common
{
    void commonSetup(Logger &logger, NetworkManager &network, MacAddress &mac, MQTTManager &mqtt)
    {
        Serial.begin(115200);
        delay(1000);

        network.begin();
        mqtt.begin();
    }

    void commonLoop(Logger &logger, NetworkManager &network, MacAddress &mac, MQTTManager &mqtt)
    {
        network.tick();

        if (network.isConnected())
        {
            mqtt.tick();
        }
    }
}