#pragma once
#include <Arduino.h>
#include <logger/Logger.h>
#include <network/NetworkManager.h>
#include <mqtt/MQTTManager.h>

#include <mac/MacAddress.h>

void commonSetup();
void commonLoop();
