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

        bool scanWiFiNetworksAsync() const;
        std::vector<WiFiNetworkDTO> getScanWiFiNetworksAsyncResults() const;

        ScanState getScanState() const;

    private:
        NetworkManager() = delete;
        NetworkManager(Logger &logger);
    };
}