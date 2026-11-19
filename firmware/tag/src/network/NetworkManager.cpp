#include "network/NetworkManager.h"

namespace tag
{
    const gtl::stack_static<WiFiNetworkDTO, TAG_NETWORK_WIFI_SCAN_MAX> NetworkManager::emptyScanResults{};

    NetworkManager &NetworkManager::init(Logger &logger)
    {
        static NetworkManager instance(logger);
        return instance;
    }

    NetworkManager::NetworkManager(Logger &logger) : common::NetworkManager(logger), scanResults(), scanParam{0, MacAddress(), false}, scanStarted(false)
    {
    }

    bool NetworkManager::scanWiFiNetworksAsync(uint8_t channel, const uint8_t *bssid)
    {
        scanStarted = false;

        logger.log(LOG_DEBUG, []() -> String128
                   {
        String128 buf;
        buf.add(F("(NetworkManager::scanWiFiNetworksAsync) Starting asynchronous Wi-Fi scan..."));
        return buf; });

        WiFi.scanNetworks(true, true, false, 300, channel, nullptr, bssid);

        if (static_cast<ScanState>(WiFi.scanComplete()) == ScanState::RUNNING)
        {
            logger.log(LOG_INFO, []() -> String128
                       {
            String128 buf;
            buf.add(F("(NetworkManager::scanWiFiNetworksAsync) Asynchronous Wi-Fi scan started."));
            return buf; });
            scanStarted = true;
            return true;
        }

        if (static_cast<ScanState>(WiFi.scanComplete()) == ScanState::FAILED)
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

    bool NetworkManager::scanWiFiNetworksAsync(bool useFilter)
    {
        if (useFilter && scanParam.enabled)
        {
            return scanWiFiNetworksAsync(scanParam.channel, scanParam.bssid.getEUI48Bytes());
        }

        return scanWiFiNetworksAsync(0, nullptr);
    }

    const gtl::stack_static<WiFiNetworkDTO, TAG_NETWORK_WIFI_SCAN_MAX> &NetworkManager::getScanWiFiNetworksAsyncResults()
    {
        if (!scanStarted)
        {
            return emptyScanResults;
        }

        int networksFound = WiFi.scanComplete();

        if (static_cast<ScanState>(networksFound) == ScanState::RUNNING)
        {
            logger.log(LOG_INFO, [&]() -> String128
                       {
                    String128 buf;
                    buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) Asynchronous Wi-Fi scan is still running."));
                    return buf; });
            return emptyScanResults;
        }

        if (static_cast<ScanState>(networksFound) == ScanState::FAILED)
        {
            logger.log(LOG_ERROR, [&]() -> String128
                       {
                    String128 buf;
                    buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) Asynchronous Wi-Fi scan failed."));
                    return buf; });
            scanStarted = false;
            return emptyScanResults;
        }

        if (networksFound == 0)
        {
            logger.log(LOG_INFO, [&]() -> String128
                       {
                    String128 buf;
                    buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) Asynchronous Wi-Fi scan completed. No Wi-Fi networks found."));
                    return buf; });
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

        scanResults.clear();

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

        scanStarted = false;
        return scanResults;
    }

    ScanState NetworkManager::getScanState() const
    {
        if (!scanStarted)
        {
            return ScanState::IDLE;
        }

        int result = WiFi.scanComplete();

        if (result >= 0)
        {
            return ScanState::COMPLETED;
        }

        return static_cast<ScanState>(result);
    }

    bool NetworkManager::isBusy() const
    {
        return getScanState() == ScanState::RUNNING;
    }

    void NetworkManager::setScanParam(const gtl::stack_static<ScanConfigItemDTO, TAG_NETWORK_WIFI_SCAN_MAX> &configs)
    {

        if (configs.length() == 0)
        {
            resetScanParam();
            return;
        }

        const auto &config = configs[0];
        this->scanParam.channel = config.channel;
        this->scanParam.bssid = config.macAddress;
        this->scanParam.enabled = true;
    }

    void NetworkManager::resetScanParam()
    {
        this->scanParam.enabled = false;
    }
}
