#pragma once
#include <Arduino.h>
#include <StringN.h>
#include "MacAddress.h"

class WiFiNetwork
{
public:
    String32 ssid;
    String32 password;
    int rssi;
    int encryptionType;
    int channel;
    MacAddress bssid;

    WiFiNetwork(const WiFiNetwork &other) = default;
    WiFiNetwork(WiFiNetwork &&other) = default;

    WiFiNetwork(const char *ssid, const char *password, int rssi,
                int encryptionType, int channel, const char *bssid)
        : ssid(ssid),
          password(password),
          rssi(rssi),
          encryptionType(encryptionType),
          channel(channel),
          bssid(bssid)
    {
    }
};
