#include "common/include/network/NetworkManager.h"

namespace common
{
    NetworkManager &NetworkManager::init(Logger &logger)
    {
        static NetworkManager instance(logger);
        return instance;
    }

    NetworkManager::NetworkManager(Logger &logger) : logger(logger), wm(), wifiReconnectTimer(WIFI_RECONNECT_INTERVAL_MS, false, GTMode::Interval), configPortalActive(false)
    {
    }

    void NetworkManager::begin()
    {
        logger.log(LOG_INFO, [this]()
                   { return F("(NetworkManager::begin) Initializing..."); });

        WiFi.setAutoConnect(false);
        WiFi.setAutoReconnect(false);

        wm.setWiFiAutoReconnect(false);
        wm.setDebugOutput(false);
        wm.setAPClientCheck(true);

        wm.setConnectTimeout(WIFI_CONNECT_TIMEOUT_SEC);
        // wm.resetSettings();
        wm.setEnableConfigPortal(false);
        wm.setConfigPortalBlocking(true);

        logger.log(LOG_INFO, [this]()
                   { return F("(NetworkManager::begin) Atempting to connect to WiFi... "); });

        if (wm.autoConnect())
        {
            logger.log(LOG_INFO, [this]()
                       {String256 buf;
                    buf += F("(NetworkManager::begin) Successfully сonnected to WiFi. SSID: '");
                    buf += wm.getWiFiSSID().c_str();
                    buf += F("'");
                    return buf; });
        }
        else
        {
            logger.log(LOG_WARN, [this]()
                       {String256 buf;
                    buf += F("(NetworkManager::begin) Failed to connect to WiFi. SSID: '");
                    buf += wm.getWiFiSSID().c_str();
                    buf += F("'");
                    return buf; });
        }

        wm.setEnableConfigPortal(true);
        wm.setConfigPortalBlocking(false);
    }

    void NetworkManager::tick()
    {
        wm.process();

        if (WiFi.status() == WL_CONNECTED)
        {
            if (configPortalActive)
            {
                logger.log(LOG_INFO, [this]()
                           { String256 buf;
                        buf += F("(NetworkManager::tick) WiFi connection restored. SSID: '");
                        buf += wm.getWiFiSSID().c_str();
                        buf += F("'");
                        return buf; });

                if (wm.getConfigPortalActive())
                {
                    wm.stopConfigPortal();
                }

                configPortalActive = false;
                wifiReconnectTimer.stop();
            }
        }
        else
        {
            if (!configPortalActive)
            {
                logger.log(LOG_WARN, [this]()
                           { String256 buf;
                        buf += F("(NetworkManager::tick) WiFi not connected. Starting config portal. AP_SSID: '");
                        buf += AP_SSID;
                        buf += F("' PASS: '");
                        buf += AP_PASS;
                        buf += F("'");
                        return buf; });

                wm.startConfigPortal(AP_SSID, AP_PASS);
                configPortalActive = true;
                wifiReconnectTimer.start();
            }
            else if (wifiReconnectTimer.tick() && WiFi.softAPgetStationNum() == 0)
            {
                logger.log(LOG_WARN, [this]()
                           { String256 buf;
                        buf += F("(NetworkManager::tick) WiFi not connected. Attempting to reconnect. SSID: '");
                        buf += wm.getWiFiSSID().c_str();
                        buf += F("'");
                        return buf; });

                wm.autoConnect();
            }
        }
    }

    bool NetworkManager::isConnected()
    {
        return (WiFi.status() == WL_CONNECTED);
    }

    StringN<18> NetworkManager::getMacAddress() const
    {
        return WiFi.macAddress().c_str();
    }
}