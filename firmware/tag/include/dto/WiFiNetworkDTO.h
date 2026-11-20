#pragma once
#include <Arduino.h>
#include <StringN.h>
#include "MacAddress.h"

struct WiFiNetworkDTO
{
    String32 ssid;
    int rssi = 0;
    int channel = 0;
    MacAddress macAddress;

    WiFiNetworkDTO() = default;
    WiFiNetworkDTO(const char *ssid, int rssi, int channel, const char *macAddress)
        : ssid(ssid),
          rssi(rssi),
          channel(channel),
          macAddress(macAddress)
    {
    }

    WiFiNetworkDTO(const WiFiNetworkDTO &other) = default;
    WiFiNetworkDTO &operator=(const WiFiNetworkDTO &other) = default;
};