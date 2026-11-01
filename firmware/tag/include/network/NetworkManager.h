#pragma once
#include "common/include/network/NetworkManager.h"
#include "dto/WiFiNetworkDTO.h"
#include "ScanState.h"

namespace tag
{
    class NetworkManager : public common::NetworkManager
    {
    public:
        static NetworkManager &init(Logger &logger);

        bool scanWiFiNetworksAsync(uint8_t channel = 0, const uint8_t *bssid = nullptr) const;
        std::vector<WiFiNetworkDTO> getScanWiFiNetworksAsyncResults() const;

        ScanState getScanState() const;

    private:
        NetworkManager() = delete;
        NetworkManager(Logger &logger);
    };
}