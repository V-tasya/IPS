#pragma once
#include "common/include/uwb/UWBManager.h"

namespace anchor
{
    class UWBManager : public common::UWBManager
    {
    public:
<<<<<<< HEAD
<<<<<<< HEAD
        static UWBManager &init(Logger &logger, const MacAddress &mac);
=======
        static UWBManager &init(common::Logger &logger, const MacAddress &mac);
>>>>>>> e305589 (feat: add modul UWBManager)
=======
        static UWBManager &init(Logger &logger, const MacAddress &mac);
>>>>>>> 476a850 (refactor: move logger out of common namespace)

        void transmitDiscoveryResp(const MacAddress &tagMac);

        
    private:
<<<<<<< HEAD
<<<<<<< HEAD
        UWBManager(Logger &logger, const MacAddress &mac);
=======
        UWBManager(common::Logger &logger, const MacAddress &mac);
>>>>>>> e305589 (feat: add modul UWBManager)
=======
        UWBManager(Logger &logger, const MacAddress &mac);
>>>>>>> 476a850 (refactor: move logger out of common namespace)
    };
}