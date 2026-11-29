#include "network/NetworkManager.h"

namespace tag
{
    const gtl::stack_static<WiFiNetworkDTO, TAG_NETWORK_WIFI_SCAN_MAX> NetworkManager::emptyScanResults{};

    NetworkManager &NetworkManager::init(Logger &logger)
    {
        static NetworkManager instance(logger);
        return instance;
    }

    NetworkManager::NetworkManager(Logger &logger) : common::NetworkManager(logger),
                                                     scanResults(),
                                                     scanParam{0, MacAddress(), false},
                                                     scanStarted(false),
                                                     scanSessionStartMs(0),
                                                     scanSessionTimeoutMs(TAG_NETWORK_WIFI_SCAN_TIMEOUT_MS)
    {
    }

    bool NetworkManager::scanWiFiNetworksAsync(uint8_t channel, const uint8_t *bssid)
    {
        if (isBusy())
        {
            logger.log(LOG_WARN, []() -> String128
                       {
            String128 buf;
            buf.add(F("(NetworkManager::scanWiFiNetworksAsync) Scan already running, skipping."));
            return buf; });
            return false;
        }

        scanResults.clear();
        scanStarted = false;

        logger.log(LOG_DEBUG, []() -> String128
                   {
        String128 buf;
        buf.add(F("(NetworkManager::scanWiFiNetworksAsync) Starting asynchronous Wi-Fi scan..."));
        return buf; });

        WiFi.scanNetworks(true, false, false, 150, channel, nullptr, bssid);

        const int state = WiFi.scanComplete();

        if (static_cast<ScanState>(state) == ScanState::RUNNING || state >= 0)
        {
            logger.log(LOG_INFO, []() -> String128
                       {
            String128 buf;
            buf.add(F("(NetworkManager::scanWiFiNetworksAsync) Asynchronous Wi-Fi scan started."));
            return buf; });
            scanStarted = true;
            scanSessionStartMs = millis();
            return true;
        }

        if (static_cast<ScanState>(state) == ScanState::FAILED)
        {
            logger.log(LOG_ERROR, []() -> String128
                       {
            String128 buf;
            buf.add(F("(NetworkManager::scanWiFiNetworksAsync) Asynchronous Wi-Fi scan failed to start."));
            return buf; });
            return false;
        }

        logger.log(LOG_WARN, []() -> String128
                   {
        String128 buf;
        buf.add(F("(NetworkManager::scanWiFiNetworksAsync) Asynchronous Wi-Fi scan did not start. Unknown error."));
        return buf; });
        return false;
    }

    bool NetworkManager::scanWiFiNetworksAsync()
    {
        scanSessionTimeoutMs = TAG_NETWORK_WIFI_SCAN_TIMEOUT_MS;
        return scanWiFiNetworksAsync(0, nullptr);
    }

    bool NetworkManager::scanWiFiNetworksFilteredAsync()
    {
        if (!scanParam.enabled)
        {
            logger.log(LOG_WARN, []() -> String128
                       {
                        String128 buf;
                        buf.add(F("(NetworkManager::scanWiFiNetworksFilteredAsync) Scan param is not set, skipping."));
                        return buf; });
            return false;
        }
        scanSessionTimeoutMs = TAG_NETWORK_WIFI_SCAN_FILTERED_TIMEOUT_MS;
        return scanWiFiNetworksAsync(scanParam.channel, scanParam.bssid.getEUI48Bytes());
    }

    const gtl::stack_static<WiFiNetworkDTO, TAG_NETWORK_WIFI_SCAN_MAX> &NetworkManager::getScanWiFiNetworksAsyncResults()
    {
        if (!scanStarted)
        {
            return emptyScanResults;
        }

        const int networksFound = WiFi.scanComplete();

        if (static_cast<ScanState>(networksFound) == ScanState::RUNNING || static_cast<ScanState>(networksFound) == ScanState::FAILED)
        {
            if (millis() - scanSessionStartMs < scanSessionTimeoutMs)
            {
                return emptyScanResults;
            }

            logger.log(LOG_ERROR, []() -> String128
                       {
                        String128 buf;
                        buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) Scan watchdog timeout."));
                        return buf; });

            esp_wifi_scan_stop();
            WiFi.scanDelete();
            scanStarted = false;
            return emptyScanResults;
        }

        if (networksFound == 0)
        {
            logger.log(LOG_INFO, []() -> String128
                       {
                String128 buf;
                buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) Asynchronous Wi-Fi scan completed. No Wi-Fi networks found."));
                return buf; });
            WiFi.scanDelete();
            scanStarted = false;
            return emptyScanResults;
        }

        logger.log(LOG_INFO, [&]() -> String128
                   {
            String128 buf;
            buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) Asynchronous Wi-Fi scan completed. Found "));
            buf.add(networksFound);
            buf.add(F(" Wi-Fi networks."));
            return buf; });

        for (int i = 0; i < networksFound; i++)
        {
            if (!scanResults.canAdd())
            {
                logger.log(LOG_WARN, []() -> String128
                           {
                    String128 buf;
                    buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) Scan results buffer full, truncating."));
                    return buf; });
                break;
            }

            scanResults.push(WiFiNetworkDTO{
                WiFi.SSID(i).c_str(),
                WiFi.RSSI(i),
                WiFi.channel(i),
                WiFi.BSSIDstr(i).c_str()});

            logger.log(LOG_DEBUG, [this]() -> String128
                       {
                const auto &net = scanResults.last();
                String128 buf;
                buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) SSID: '"));
                buf.add(net.ssid);
                buf.add(F("', rssi: "));
                buf.add(net.rssi);
                buf.add(F(", channel: "));
                buf.add(net.channel);
                buf.add(F(", mac: '"));
                buf.add(net.macAddress.getEUI48Str());
                buf.add(F("'"));
                return buf; });
        }

        WiFi.scanDelete();
        scanStarted = false;
        return scanResults;
    }

    ScanState NetworkManager::getScanState() const
    {
        if (!scanStarted)
        {
            return ScanState::IDLE;
        }

        const int result = WiFi.scanComplete();

        if (result >= 0)
        {
            return ScanState::COMPLETED;
        }

        if (millis() - scanSessionStartMs < scanSessionTimeoutMs)
        {
            return ScanState::RUNNING;
        }

        return ScanState::FAILED;
    }

    bool NetworkManager::isBusy() const
    {
        return getScanState() == ScanState::RUNNING;
    }

    void NetworkManager::setScanParam(const ScanConfigDTO &configs)
    {
        if (configs.configs.length() == 0)
        {
            resetScanParam();
            return;
        }

        const auto &config = configs.configs[0];
        this->scanParam.channel = config.channel;
        this->scanParam.bssid = config.macAddress;
        this->scanParam.enabled = true;
    }

    bool NetworkManager::hasScanParam() const
    {
        return this->scanParam.enabled;
    }

    void NetworkManager::resetScanParam()
    {
        this->scanParam.enabled = false;
    }
}

//TODO: Написать так тчобы фильтр был не только по одну сеть а под несколько