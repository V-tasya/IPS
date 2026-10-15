#pragma once
#include <Arduino.h>
#include <StringN.h>
#include "MacAddress.h"

struct WiFiNetworkDTO
{
    String32 ssid;
    int rssi;
    int channel;
    MacAddress macAddress;

    WiFiNetworkDTO(const char *ssid, int rssi, int channel, const MacAddress &macAddress)
        : ssid(ssid),
          rssi(rssi),
          channel(channel),
          macAddress(macAddress)
    {
    }

    WiFiNetworkDTO(const WiFiNetworkDTO &other) = default;
    WiFiNetworkDTO(WiFiNetworkDTO &&other) = default;
};