#pragma once
#include "common/include/uwb/UWBManager.h"

namespace anchor
{
    class UWBManager : public common::UWBManager
    {
    public:
        static UWBManager &init(common::Logger &logger, const MacAddress &mac);

        void transmitDiscoveryResp(const MacAddress &tagMac);

        
    private:
        UWBManager(common::Logger &logger, const MacAddress &mac);
    };
}