#pragma once
#include <Arduino.h>
#include <IotWebConf.h>
#include <GTimer.h>
#include "common/include/logger/Logger.h"

#ifndef NETWORK_AP_SSID
#error "NETWORK_AP_SSID must be defined in platformio.ini"
#endif

#ifndef NETWORK_AP_PASS
#error "NETWORK_AP_PASS must be defined in platformio.ini"
#endif

#ifndef NETWORK_WIFI_CONNECT_TIMEOUT_MS
#error "NETWORK_WIFI_CONNECT_TIMEOUT_MS must be defined in platformio.ini"
#endif

#ifndef NETWORK_WIFI_RECONNECT_INTERVAL_MS
#error "NETWORK_WIFI_RECONNECT_INTERVAL_MS must be defined in platformio.ini"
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
        virtual bool isBusy() const;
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