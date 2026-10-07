#pragma once
#include "common/include/network/NetworkManager.h"
#include "WiFiNetwork.h"
#include "ScanState.h"

namespace tag
{
    class NetworkManager : public common::NetworkManager
    {
    public:
        static NetworkManager &init(common::Logger &logger);

        bool scanWiFiNetworksAsync() const;
        std::vector<WiFiNetwork> getScanWiFiNetworksAsyncResults() const;

        ScanState getScanState() const;

    private:
        NetworkManager() = delete;
        NetworkManager(common::Logger &logger);
    };
}
g