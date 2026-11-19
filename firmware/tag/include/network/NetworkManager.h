#pragma once
#include <GTL.h>

#include "common/include/network/NetworkManager.h"
#include "dto/WiFiNetworkDTO.h"
#include "dto/ScanConfigDTO.h"
#include "ScanState.h"

#ifndef TAG_NETWORK_WIFI_SCAN_MAX
#error "TAG_NETWORK_WIFI_SCAN_MAX must be defined in platformio.ini"
#endif

namespace tag
{
    class NetworkManager : public common::NetworkManager
    {
    public:
        static NetworkManager &init(Logger &logger);
        bool scanWiFiNetworksAsync(bool useFilter = true);
        const gtl::stack_static<WiFiNetworkDTO, TAG_NETWORK_WIFI_SCAN_MAX> &getScanWiFiNetworksAsyncResults();

        ScanState getScanState() const;
        bool isBusy() const override;

        void setScanParam(const gtl::stack_static<ScanConfigItemDTO, TAG_NETWORK_WIFI_SCAN_MAX> &configs);
        void resetScanParam();

    private:
        struct ScanParam
        {
            uint8_t channel;
            MacAddress bssid;
            bool enabled;
        };

        gtl::stack_static<WiFiNetworkDTO, TAG_NETWORK_WIFI_SCAN_MAX> scanResults;
        const static gtl::stack_static<WiFiNetworkDTO, TAG_NETWORK_WIFI_SCAN_MAX> emptyScanResults;

        ScanParam scanParam;
        bool scanStarted;

        bool scanWiFiNetworksAsync(uint8_t channel, const uint8_t *bssid);
        NetworkManager() = delete;
        NetworkManager(Logger &logger);
    };
}