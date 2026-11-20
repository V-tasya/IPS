#include "common/include/uwb/UWBManager.h"

namespace common
{
    UWBManager::UWBManager(Logger &logger, const MacAddress &mac) : logger(logger),
                                                                    mac(mac),
                                                                    uwbReconnectTimer(UWB_RECONNECT_INTERVAL_MS, false, GTMode::Timeout)
    {
    }

    void UWBManager::reset()
    {
        sentAck = false;
        receivedAck = false;
        uwbReconnectTimer.stop();
    }

    void UWBManager::begin()
    {
        logger.log(LOG_INFO, [this]()
                   { return F("(UWBManager::begin) Initializing..."); });

        DW1000Ng::initialize(PIN_SS, PIN_IRQ, PIN_RST);
        detachInterrupt(digitalPinToInterrupt(PIN_IRQ));
        attachInterrupt(digitalPinToInterrupt(PIN_IRQ), []()
                        { interruptFlag = true; }, RISING);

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

        char msg[128];
        String256 buf;

        DW1000Ng::getPrintableDeviceIdentifier(msg);
        buf.clear();
        buf += F("(UWBManager::begin) Device ID (DEV_ID): ");
        buf += msg;
        logger.log(LOG_DEBUG, [&buf]()
                   { return buf; });

        DW1000Ng::getPrintableExtendedUniqueIdentifier(msg);
        buf.clear();
        buf += F("(UWBManager::begin) EUI-64 (Unique MAC): ");
        buf += msg;
        logger.log(LOG_DEBUG, [&buf]()
                   { return buf; });

        DW1000Ng::getPrintableNetworkIdAndShortAddress(msg);
        buf.clear();
        buf += F("(UWBManager::begin) Network ID & Address: ");
        buf += msg;
        logger.log(LOG_DEBUG, [&buf]()
                   { return buf; });

        DW1000Ng::getPrintableDeviceMode(msg);
        buf.clear();
        buf += F("(UWBManager::begin) Device Mode (Config/c.f): ");
        buf += msg;
        logger.log(LOG_DEBUG, [&buf]()
                   { return buf; });
    }

    void UWBManager::tick()
    {
        if (interruptFlag)
        {
            interruptFlag = false;
            DW1000Ng::interruptServiceRoutine();
        }

        if (isRadioBusy() && !sentAck && !receivedAck)
        {
            if (!uwbReconnectTimer.running())
            {
                uwbReconnectTimer.start();
            }

            if (uwbReconnectTimer.tick())
            {
                reset();
            }
        }
        else
        {
            if (uwbReconnectTimer.running())
            {
                uwbReconnectTimer.stop();
            }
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