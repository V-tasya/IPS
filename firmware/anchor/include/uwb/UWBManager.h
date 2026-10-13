#pragma once
#include "common/include/uwb/UWBManager.h"

namespace anchor
{
    class UWBManager : public common::UWBManager
    {
    public:
<<<<<<< HEAD
        static UWBManager &init(Logger &logger, const MacAddress &mac);
=======
        static UWBManager &init(common::Logger &logger, const MacAddress &mac);
>>>>>>> e305589 (feat: add modul UWBManager)

        void transmitDiscoveryResp(const MacAddress &tagMac);

        
    private:
<<<<<<< HEAD
        UWBManager(Logger &logger, const MacAddress &mac);
=======
        UWBManager(common::Logger &logger, const MacAddress &mac);
>>>>>>> e305589 (feat: add modul UWBManager)
    };
}