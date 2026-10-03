#pragma once
#include <Arduino.h>
#include "common/include/logger/Logger.h"
#include "common/include/network/NetworkManager.h"
#include "common/include/mqtt/MQTTManager.h"
#include "common/include/mac/MacAddress.h"

namespace common
{
    void commonSetup(Logger &logger, NetworkManager &network, MacAddress &mac, MQTTManager &mqtt);
    void commonLoop(Logger &logger, NetworkManager &network, MacAddress &mac, MQTTManager &mqtt);
}
