#pragma once
#include <Arduino.h>
#include <WiFiManager.h>
#include <GTimer.h>
#include "common/include/logger/Logger.h"

#ifndef AP_SSID
#define AP_SSID "Tag"
#endif

#ifndef AP_PASS
#define AP_PASS "12345678"
#endif

#ifndef WIFI_CONNECT_TIMEOUT_SEC
#define WIFI_CONNECT_TIMEOUT_SEC 15
#endif

#ifndef WIFI_RECONNECT_INTERVAL_MS
#define WIFI_RECONNECT_INTERVAL_MS 60000
#endif

namespace common
{
    class NetworkManager
    {
    public:
        static NetworkManager &init(Logger &logger);
        virtual void begin();
        virtual void tick();

        bool isConnected();
        StringN<18> getMacAddress() const;

        virtual ~NetworkManager() = default;
        
    protected:
        Logger &logger;
        WiFiManager wm;

        GTimer<millis> wifiReconnectTimer;
        bool configPortalActive;

        NetworkManager(Logger &logger);
    };
}