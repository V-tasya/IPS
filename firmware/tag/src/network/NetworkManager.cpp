#include "tag/include/network/NetworkManager.h" //TODO поменять путь доавить logger в begin

namespace tag
{
    NetworkManager &NetworkManager::init(Logger &logger)
    {
        static NetworkManager instance(logger);
        return instance;
    }

    NetworkManager::NetworkManager(Logger &logger) : common::NetworkManager(logger)
    {
    }

    bool NetworkManager::scanWiFiNetworksAsync() const
    {
        logger.log(LOG_DEBUG, []() -> String128
                   {
        String128 buf;
        buf.add(F("(NetworkManager::scanWiFiNetworksAsync) Starting asynchronous Wi-Fi scan..."));
        return buf; });

        WiFi.scanNetworks(true, true);

        if (static_cast<ScanState>(WiFi.scanComplete()) == ScanState::RUNNING)
        {
            logger.log(LOG_INFO, []() -> String128
                       {
            String128 buf;
            buf.add(F("(NetworkManager::scanWiFiNetworksAsync) Asynchronous Wi-Fi scan started."));
            return buf; });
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

    std::vector<WiFiNetworkDTO> NetworkManager::getScanWiFiNetworksAsyncResults() const
    {
        int networksFound = WiFi.scanComplete();

        if (static_cast<ScanState>(networksFound) == ScanState::RUNNING)
        {
            logger.log(LOG_INFO, [&]() -> String128
                       {
                    String128 buf;
                    buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) Asynchronous Wi-Fi scan is still running."));
                    return buf; });
            return {};
        }

        if (static_cast<ScanState>(networksFound) == ScanState::FAILED)
        {
            logger.log(LOG_ERROR, [&]() -> String128
                       {
                    String128 buf;
                    buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) Asynchronous Wi-Fi scan failed."));
                    return buf; });
            return {};
        }

        if (networksFound == 0)
        {
            logger.log(LOG_INFO, [&]() -> String128
                       {
                    String128 buf;
                    buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) Asynchronous Wi-Fi scan completed. No Wi-Fi networks found."));
                    return buf; });
            return {};
        }

        logger.log(LOG_INFO, [&]() -> String128
                   {
                String128 buf;
                buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) Asynchronous Wi-Fi scan completed. Found "));
                buf.add(networksFound);
                buf.add(F(" Wi-Fi networks."));
                return buf; });

        std::vector<WiFiNetworkDTO> networks;
        networks.reserve(networksFound);

        for (int i = 0; i < networksFound; i++)
        {
            WiFiNetworkDTO newNetwork(
                WiFi.SSID(i).c_str(),
                // "",
                WiFi.RSSI(i),
                // WiFi.encryptionType(i),
                WiFi.channel(i),
                WiFi.BSSIDstr(i).c_str());

            networks.push_back(std::move(newNetwork));

            logger.log(LOG_DEBUG, [&i, &networks]() -> String128
                       {
                    String128 buf;
                    buf.add(F("(NetworkManager::getScanWiFiNetworksAsyncResults) SSID: "));
                    buf.add(networks[i].ssid);
                    buf.add(F(", RSSI: "));
                    buf.add(networks[i].rssi);
                    // buf.add(F(", EncryptionType: "));
                    // buf.add(networks[i].encryptionType);
                    buf.add(F(", Channel: "));
                    buf.add(networks[i].channel);
                    buf.add(F(", MAC: "));
                    buf.add(networks[i].macAddress.getEUI48Str());
                    return buf; });
        }
        return networks;
    }

    ScanState NetworkManager::getScanState() const
    {
        int result = WiFi.scanComplete();

        if (result >= 0)
        {
            return ScanState::COMPLETED;
        }

        return static_cast<ScanState>(result);
    }
}
