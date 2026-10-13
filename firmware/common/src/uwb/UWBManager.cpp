#include "common/include/uwb/UWBManager.h"

namespace common
{
    volatile boolean sentAck = false;
    volatile boolean receivedAck = false;

    UWBManager::UWBManager(Logger &logger, const MacAddress &mac) : logger(logger), mac(mac), uwbReconnectTimer(UWB_RECONNECT_INTERVAL_MS, false, GTMode::Timeout), uwbState(UwbState::Idle)
    {
    }

    void UWBManager::begin()
    {
        logger.log(LOG_INFO, [this]()
                   { return F("(UWBManager::begin) Initializing..."); });

        DW1000Ng::initialize(PIN_SS, PIN_IRQ, PIN_RST);
        DW1000Ng::applyConfiguration(getDefaultConfig());
        DW1000Ng::applyInterruptConfiguration(getDefaultInterruptConfig());
        DW1000Ng::enableFrameFiltering(getDefaultFrameFilteringConfig());

        byte eui[8];
        mac.getEUI64Bytes(eui);
        DW1000Ng::setEUI(eui);
        
        DW1000Ng::setDeviceAddress(mac.getShortMacAddress());
        DW1000Ng::setNetworkId(NET_ID);
        DW1000Ng::setAntennaDelay(ANTEN_DELAY);
        DW1000Ng::attachSentHandler([]()
                                    { sentAck = true; });
        DW1000Ng::attachReceivedHandler([]()
                                        { receivedAck = true; });
    }

    void UWBManager::reset()
    {
        sentAck = false;
        receivedAck = false;
        uwbState = UwbState::Idle;
    }

    void UWBManager::tick()
    {
        if (uwbState == UwbState::Idle && !sentAck && !receivedAck)
        {
            if (uwbReconnectTimer.tick())
            {
                uwbState = UwbState::Error;
                // uwbReconnectTimer.stop();
                reset();
            }
            return;
        }
    }

    device_configuration_t UWBManager::getDefaultConfig() const
    {
        return DEFAULT_CONFIG;
    }

    interrupt_configuration_t UWBManager::getDefaultInterruptConfig() const
    {
        return DEFAULT_INTERRUPT_CONFIG;
    }

    frame_filtering_configuration_t UWBManager::getDefaultFrameFilteringConfig() const
    {
        return FRAME_FILTER_CONFIG;
    }
}