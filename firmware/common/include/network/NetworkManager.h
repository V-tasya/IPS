#pragma once
#include <Arduino.h>
#include <IotWebConf.h>
#include <GTimer.h>
#include "common/include/logger/Logger.h"

#ifndef AP_SSID
#define AP_SSID "Device"
#endif

#ifndef AP_PASS
#define AP_PASS "12345678"
#endif

#ifndef WIFI_CONNECT_TIMEOUT_MS
#define WIFI_CONNECT_TIMEOUT_MS 15000
#endif

#ifndef WIFI_RECONNECT_INTERVAL_MS
#define WIFI_RECONNECT_INTERVAL_MS 30000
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
        DNSServer dnsServer;
        WebServer server;
        IotWebConf iotWebConf;

        NetworkManager(Logger &logger);

    private:
        void handleConfig(iotwebconf::WebRequestWrapper *webRequestWrapper);
    };
}