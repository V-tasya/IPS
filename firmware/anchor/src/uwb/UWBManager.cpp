#include "uwb/UWBManager.h"

namespace anchor
{
    UWBManager &UWBManager::init(common::Logger &logger, const MacAddress &mac)
    {
        static UWBManager instance(logger, mac);
        return instance;
    }

    UWBManager::UWBManager(common::Logger &logger, const MacAddress &mac) : common::UWBManager(logger, mac)
    {
    }

    void UWBManager::transmitDiscoveryResp(const MacAddress &tagMac)
    {
        byte Resp[] = {DATA, SHORT_SRC_AND_DEST, DW1000NgRTLS::increaseSequenceNumber(), 0, 0, 0, 0, 0, 0, ACTIVITY_CONTROL, DISCOVERY_FINISHED, 0, 0};
        DW1000Ng::getNetworkId(&Resp[3]);
        tagMac.getShortMacAddress(&Resp[5]);
        DW1000Ng::getDeviceAddress(&Resp[7]);
        DW1000Ng::setTransmitData(Resp, sizeof(Resp));
        DW1000Ng::startTransmit();
    }
}
