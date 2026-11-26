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
                                                     iotWebConf(NETWORK_AP_SSID, &dnsServer, &server, NETWORK_AP_PASS)
    {
    }

    void NetworkManager::begin()
    {
        logger.log(LOG_INFO, [this]()
                   { return F("(NetworkManager::begin) Initializing..."); });

        WiFi.setAutoConnect(false);
        WiFi.setAutoReconnect(false);
        iotWebConf.skipApStartup();
        iotWebConf.disableBlink();

        iotWebConf.setWifiConnectionCallback([this]()
                                             { logger.log(LOG_INFO, [this]()
                                                          {String256 buf;
                                                            buf.add(F("(NetworkManager::onConnect) Successfully сonnected to WiFi. SSID: '"));
                                                            buf.add(iotWebConf.getWifiAuthInfo().ssid);
                                                            buf.add(F("'"));
                                                            return buf; }); });

        iotWebConf.setWifiConnectionFailedHandler([this]()
                                                  { logger.log(LOG_WARN, [this]()
                                                                {String256 buf;
                                                                    buf.add(F("(NetworkManager::onConnect) Failed to connect to WiFi. SSID: '"));
                                                                    buf.add(iotWebConf.getWifiAuthInfo().ssid);
                                                                    buf.add(F("'"));
                                                                    return buf; });
                                                    return nullptr; });

        iotWebConf.init();

        iotWebConf.setWifiConnectionTimeoutMs(NETWORK_WIFI_CONNECT_TIMEOUT_MS);

        iotWebConf.getThingNameParameter()->visible = true;
        iotWebConf.getThingNameParameter()->defaultValue = NETWORK_AP_SSID;
        iotWebConf.getThingNameParameter()->applyDefaultValue();

        iotWebConf.getApPasswordParameter()->visible = false;
        iotWebConf.getApPasswordParameter()->defaultValue = NETWORK_AP_PASS;
        iotWebConf.getApPasswordParameter()->applyDefaultValue();

        static char _apTimeoutStr[IOTWEBCONF_WORD_LEN];
        itoa(NETWORK_WIFI_RECONNECT_INTERVAL_MS / 1000, _apTimeoutStr, 10);
        iotWebConf.getApTimeoutParameter()->visible = false;
        iotWebConf.getApTimeoutParameter()->defaultValue = _apTimeoutStr;
        iotWebConf.getApTimeoutParameter()->applyDefaultValue();
        iotWebConf.setApTimeoutMs(atoi(_apTimeoutStr) * 1000);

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

    bool NetworkManager::isBusy() const
    {
        return false;
    }

    StringN<18> NetworkManager::getMacAddress() const
    {
        return WiFi.macAddress().c_str();
    }
}