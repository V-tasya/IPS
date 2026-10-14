#pragma once
#include <Arduino.h>
#include <StringN.h>
#include "MacAddress.h"

struct WiFiNetworkDTO
{
    String32 ssid;
    int rssi;
    int channel;
    MacAddress bssid;

    WiFiNetworkDTO(const char *ssid, int rssi, int channel, const char *bssid)
        : ssid(ssid),
          rssi(rssi),
          channel(channel),
          bssid(bssid)
    {
    }

    WiFiNetworkDTO(const WiFiNetworkDTO &other) = default;
    WiFiNetworkDTO(WiFiNetworkDTO &&other) = default;
};