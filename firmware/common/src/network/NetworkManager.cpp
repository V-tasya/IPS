#include "common/include/network/NetworkManager.h"

namespace common
{
    NetworkManager &NetworkManager::init(Logger &logger)
    {
        static NetworkManager instance(logger);
        return instance;
    }

    NetworkManager::NetworkManager(Logger &logger) : logger(logger),
                                                     dnsServer(),
                                                     server(80),
                                                     iotWebConf(AP_SSID, &dnsServer, &server, AP_PASS)
    {
    }

    void NetworkManager::begin()
    {
        logger.log(LOG_INFO, [this]()
                   { return F("(NetworkManager::begin) Initializing..."); });

        WiFi.setAutoConnect(false);
        WiFi.setAutoReconnect(false);

        iotWebConf.setWifiConnectionTimeoutMs(WIFI_CONNECT_TIMEOUT_MS);
        iotWebConf.setApTimeoutMs(WIFI_RECONNECT_INTERVAL_MS);
        iotWebConf.skipApStartup();
        iotWebConf.disableBlink();

        iotWebConf.setWifiConnectionCallback([this]()
                                             { logger.log(LOG_INFO, [this]()
                                                          {String256 buf;
                                                            buf.add(F("(NetworkManager::begin) Successfully сonnected to WiFi. SSID: '"));
                                                            buf.add(iotWebConf.getWifiAuthInfo().ssid);
                                                            buf.add(F("'"));
                                                            return buf; }); });

        iotWebConf.setWifiConnectionFailedHandler([this]()
                                                  { logger.log(LOG_WARN, [this]()
                                                                {String256 buf;
                                                                    buf.add(F("(NetworkManager::begin) Failed to connect to WiFi. SSID: '"));
                                                                    buf.add(iotWebConf.getWifiAuthInfo().ssid);
                                                                    buf.add(F("'"));
                                                                    return buf; });
                                                    return nullptr; });

        // iotWebConf.getSystemParameterGroup()->applyDefaultValue();
        // iotWebConf.saveConfig();

        iotWebConf.init();
        
        // iotWebConf.getThingNameParameter()->visible = true;
        // iotWebConf.getThingNameParameter()->defaultValue = AP_SSID;
        // iotWebConf.getThingNameParameter()->applyDefaultValue();
        iotWebConf.getApPasswordParameter()->visible = false;
        iotWebConf.getApPasswordParameter()->defaultValue = AP_PASS;
        iotWebConf.getApPasswordParameter()->applyDefaultValue();

        server.on("/", [this]()
                  {   if (iotWebConf.handleCaptivePortal()) return;
                      iotWebConf.handleConfig(); });
        server.onNotFound([this]()
                          { iotWebConf.handleNotFound(); });
    }

    void NetworkManager::tick()
    {
        iotWebConf.doLoop();
    }

    bool NetworkManager::isConnected()
    {
        return (iotWebConf.getState() == iotwebconf::OnLine);
    }

    StringN<18> NetworkManager::getMacAddress() const
    {
        return WiFi.macAddress().c_str();
    }
}