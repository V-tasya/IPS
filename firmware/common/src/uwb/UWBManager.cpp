#include "common/include/uwb/UWBManager.h"

namespace common
{
    UWBManager::UWBManager(Logger &logger, const MacAddress &mac) : logger(logger),
                                                                    mac(mac),
                                                                    watchdogTimer(UWB_WATCHDOG_TIMEOUT_MS, false, GTMode::Timeout)
    {
    }

    void UWBManager::reset()
    {
        sentAck = false;
        receivedAck = false;
        watchdogTimer.stop();
    }

    void UWBManager::begin() //TODO: Добавить флаг состояния uwb модуля прочитался ли он
    {
        logger.log(LOG_INFO, [this]()
                   { return F("(UWBManager::begin) Initializing..."); });

        DW1000Ng::initialize(UWB_SS_PIN, UWB_IRQ_PIN, UWB_RST_PIN);
        detachInterrupt(digitalPinToInterrupt(UWB_IRQ_PIN));
        attachInterrupt(digitalPinToInterrupt(UWB_IRQ_PIN), []()
                        { interruptFlag = true; }, RISING);

        DW1000Ng::applyConfiguration(getDefaultConfig());
        DW1000Ng::applyInterruptConfiguration(getDefaultInterruptConfig());
        DW1000Ng::enableFrameFiltering(getDefaultFrameFilteringConfig());

        byte eui[8];
        mac.getEUI64Bytes(eui);
        DW1000Ng::setEUI(eui);

        DW1000Ng::setDeviceAddress(mac.getShortMacAddress());
        DW1000Ng::setNetworkId(UWB_NET_ID);
        DW1000Ng::setAntennaDelay(UWB_ANTENNA_DELAY);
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
            if (!watchdogTimer.running())
            {
                watchdogTimer.start();
            }

            if (watchdogTimer.tick())
            {
                reset();
            }
        }
        else
        {
            if (watchdogTimer.running())
            {
                watchdogTimer.stop();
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