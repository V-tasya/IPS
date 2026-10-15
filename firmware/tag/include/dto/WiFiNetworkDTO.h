#pragma once
#include <Arduino.h>
#include <StringN.h>
#include "MacAddress.h"

struct WiFiNetworkDTO
{
    String32 ssid;
    int rssi;
    int channel;
    MacAddress mac;

    WiFiNetworkDTO(const char *ssid, int rssi, int channel, const char *mac)
        : ssid(ssid),
          rssi(rssi),
          channel(channel),
          mac(mac)
    {
    }

    WiFiNetworkDTO(const WiFiNetworkDTO &other) = default;
    WiFiNetworkDTO(WiFiNetworkDTO &&other) = default;
};