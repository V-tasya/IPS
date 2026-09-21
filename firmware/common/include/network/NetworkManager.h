#pragma once
#include <Arduino.h>
#include <WiFiManager.h>
#include <GTimer.h>
#include <logger/Logger.h>

#ifndef AP_SSID
#define AP_SSID "Tag"
#endif

#ifndef AP_PASS
#define AP_PASS "12345678"
#endif

#ifndef WIFI_CONNECT_TIMEOUT
#define WIFI_CONNECT_TIMEOUT 8
#endif

class NetworkManager
{
public:
    static NetworkManager &init(Logger &logger);
    void begin();
    void tick();

    bool isConnected();
    const char *getMacAddress() const;

private:
    Logger &logger;
    WiFiManager wm;

    GTimer<millis> wifiReconnectTimer;
    bool configPortalActive;

    explicit NetworkManager(Logger &logger);
};