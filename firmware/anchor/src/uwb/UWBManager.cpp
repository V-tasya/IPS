#include "uwb/UWBManager.h"

namespace anchor
{
    UWBManager &UWBManager::init(Logger &logger, const MacAddress &mac)
    {
        static UWBManager instance(logger, mac);
        return instance;
    }

    UWBManager::UWBManager(Logger &logger, const MacAddress &mac) : common::UWBManager(logger, mac),
                                                                    uwbState(UWBAnchorRadioState::Idle),
                                                                    scanSession(UWB_SCAN_SESSION_TIMEOUT_MS),
                                                                    discoveryReplyDelayUs(UWB_SCAN_REPLY_BASE_DELAY_US + ((mac.getShortMacAddress() % ANCHOR_UWB_SCAN_REPLY_SLOTS_COUNT) * UWB_SCAN_REPLY_STEP_US)),
                                                                    timeDiscoveryReceived(0),
                                                                    rangingSession(UWB_RANGING_SESSION_TIMEOUT_MS),
                                                                    rangingTagShortMacAddress(0),
                                                                    timePollReceived(0),
                                                                    timePollAckSent(0)
    {
    }

    // void UWBManager::transmitDiscoveryResp(byte tag_address[])
    // {
    //     byte Resp[] = {DATA, SHORT_SRC_AND_DEST, DW1000NgRTLS::increaseSequenceNumber(), 0, 0, 0, 0, 0, 0, ACTIVITY_CONTROL, DISCOVERY_FINISHED, 0, 0, 0, 0, 0, 0, 0, 0};
    //     DW1000Ng::getNetworkId(&Resp[3]);
    //     memcpy(&Resp[5], tag_address, 2);
    //     DW1000Ng::getDeviceAddress(&Resp[7]);
    //     mac.getEUI64Bytes(&Resp[11]);
    //     DW1000Ng::setTransmitData(Resp, sizeof(Resp));
    //     DW1000Ng::startTransmit();
    // }

    void UWBManager::transmitDiscoveryResp(byte tag_address[], uint16_t reply_delay)
    {
        byte futureTimeBytes[LENGTH_TIMESTAMP];
        uint64_t timeRespFuture = timeDiscoveryReceived + DW1000NgTime::microsecondsToUWBTime(reply_delay);
        DW1000NgUtils::writeValueToBytes(futureTimeBytes, timeRespFuture, LENGTH_TIMESTAMP);
        DW1000Ng::setDelayedTRX(futureTimeBytes);

        byte Resp[] = {DATA, SHORT_SRC_AND_DEST, DW1000NgRTLS::increaseSequenceNumber(), 0, 0, 0, 0, 0, 0, ACTIVITY_CONTROL, DISCOVERY_FINISHED, 0, 0, 0, 0, 0, 0, 0, 0};
        DW1000Ng::getNetworkId(&Resp[3]);
        memcpy(&Resp[5], tag_address, 2);
        DW1000Ng::getDeviceAddress(&Resp[7]);
        mac.getEUI64Bytes(&Resp[11]);
        DW1000Ng::setTransmitData(Resp, sizeof(Resp));
        DW1000Ng::startTransmit(TransmitMode::DELAYED);
    }

    void UWBManager::transmitResponseToPoll(byte tag_short_address[], uint16_t reply_delay)
    {
        byte futureTimeBytes[LENGTH_TIMESTAMP];
        uint64_t timePollAckFuture = timePollReceived + DW1000NgTime::microsecondsToUWBTime(reply_delay);
        DW1000NgUtils::writeValueToBytes(futureTimeBytes, timePollAckFuture, LENGTH_TIMESTAMP);
        DW1000Ng::setDelayedTRX(futureTimeBytes);

        byte pollAck[] = {DATA, SHORT_SRC_AND_DEST, DW1000NgRTLS::increaseSequenceNumber(), 0, 0, 0, 0, 0, 0, ACTIVITY_CONTROL, RANGING_CONTINUE, 0, 0};
        DW1000Ng::getNetworkId(&pollAck[3]);
        memcpy(&pollAck[5], tag_short_address, 2);
        DW1000Ng::getDeviceAddress(&pollAck[7]);
        DW1000Ng::setTransmitData(pollAck, sizeof(pollAck));
        DW1000Ng::startTransmit(TransmitMode::DELAYED);
    }

    void UWBManager::transmitRangeReport(byte tag_address[], float distanceMeters)
    {
        byte Resp[] = {DATA, SHORT_SRC_AND_DEST, DW1000NgRTLS::increaseSequenceNumber(), 0, 0, 0, 0, 0, 0, ACTIVITY_CONTROL, ACTIVITY_FINISHED, 0, 0, 0, 0};
        DW1000Ng::getNetworkId(&Resp[3]);
        memcpy(&Resp[5], tag_address, 2);
        DW1000Ng::getDeviceAddress(&Resp[7]);
        memcpy(&Resp[11], &distanceMeters, sizeof(float));
        DW1000Ng::setTransmitData(Resp, sizeof(Resp));
        DW1000Ng::startTransmit();
    }

    double UWBManager::computeRangeAsymmetric(
        uint64_t timePollSent,
        uint64_t timePollReceived,
        uint64_t timePollAckSent,
        uint64_t timePollAckReceived,
        uint64_t timeRangeSent,
        uint64_t timeRangeReceived)
    {
        uint64_t round1_ticks = (timePollAckReceived - timePollSent) & TIME_MAX;
        uint64_t reply1_ticks = (timePollAckSent - timePollReceived) & TIME_MAX;
        uint64_t round2_ticks = (timeRangeReceived - timePollAckSent) & TIME_MAX;
        uint64_t reply2_ticks = (timeRangeSent - timePollAckReceived) & TIME_MAX;

        double round1 = static_cast<double>(round1_ticks);
        double reply1 = static_cast<double>(reply1_ticks);
        double round2 = static_cast<double>(round2_ticks);
        double reply2 = static_cast<double>(reply2_ticks);

        double tof_uwb = ((round1 * round2 - reply1 * reply2) / (round1 + round2 + reply1 + reply2));
        double distance = tof_uwb * DISTANCE_OF_RADIO;

        return distance;
    }

    void UWBManager::failRangingTag()
    {
        rangingSession.reset();
        logger.log(LOG_WARN, [this]() -> String128
                   {
                        String128 buf;
                        buf.add(F("(UWBManager::failRangingTag) Ranging session failed (timeout) with tag '"));
                        buf.add(MacAddress::getShortMacStr(rangingTagShortMacAddress));
                        buf.add(F("'."));
                        return buf; });

        uwbState = UWBAnchorRadioState::Idle;
        rangingTagShortMacAddress = 0;

        // interruptFlag = false;
        // DW1000Ng::interruptServiceRoutine();
        DW1000Ng::forceTRxOff();
        DW1000Ng::startReceive();
    }

    void UWBManager::completeRangingTag()
    {
        rangingSession.complete();
        rangingSession.reset();

        logger.log(LOG_INFO, [this]() -> String128
                   {
                        String128 buf;
                        buf.add(F("(UWBManager::completeRangingTag) Ranging session completed with tag '"));
                        buf.add(MacAddress::getShortMacStr(rangingTagShortMacAddress));
                        buf.add(F("'."));
                        return buf; });

        uwbState = UWBAnchorRadioState::Idle;
        rangingTagShortMacAddress = 0;
    }

    void UWBManager::failScanTag()
    {
        scanSession.reset();
        logger.log(LOG_WARN, [this]() -> String128
                   {
                        String128 buf;
                        buf.add(F("(UWBManager::failScanTag) Discovery session failed (timeout) with tag."));
                        return buf; });

        uwbState = UWBAnchorRadioState::Idle;

        // interruptFlag = false;
        // DW1000Ng::interruptServiceRoutine();
        DW1000Ng::forceTRxOff();
        DW1000Ng::startReceive();
    }

    void UWBManager::completeScanTag()
    {
        scanSession.complete();
        scanSession.reset();

        logger.log(LOG_INFO, [this]() -> String128
                   {
                        String128 buf;
                        buf.add(F("(UWBManager::completeScanTag) Discovery session completed with tag."));
                        return buf; });

        uwbState = UWBAnchorRadioState::Idle;
    }

    bool UWBManager::isRadioBusy() const
    {
        return uwbState != UWBAnchorRadioState::Idle && uwbState != UWBAnchorRadioState::Error;
    }

    bool UWBManager::isBusy() const
    {
        return isRadioBusy();
    }

    void UWBManager::reset()
    {
        logger.log(LOG_WARN, []() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::reset) Resetting UWBmanager."));
            return buf; });

        uwbState = UWBAnchorRadioState::Idle;
        timeDiscoveryReceived = 0;
        rangingTagShortMacAddress = 0;
        timePollReceived = 0;
        timePollAckSent = 0;
        scanSession.reset();
        rangingSession.reset();

        common::UWBManager::reset();
        DW1000Ng::forceTRxOff();
        DW1000Ng::startReceive();
    }

    void UWBManager::begin()
    {
        common::UWBManager::begin();
        DW1000Ng::forceTRxOff();
        DW1000Ng::startReceive();

        logger.log(LOG_DEBUG, [this]()
                   { String128 buf;
                        buf.add(F("(UWBManager::begin) Discovery reply delay: "));
                        buf.add(discoveryReplyDelayUs);
                        buf.add(F(" us"));
                        return buf; });

        logger.log(LOG_INFO, [this]()
                   { return F("(UWBManager::begin) initialized."); });
    }

    void UWBManager::tick()
    {
        common::UWBManager::tick();

        if (sentAck)
        {
            sentAck = false;

            switch (uwbState)
            {
            case UWBAnchorRadioState::TransmittingDiscoveryResp:
                completeScanTag();
                logger.log(LOG_DEBUG, [this]()
                           { return F("(UWBManager::tick) Discovery session response sent, waiting for next discovery request..."); });
                break;
            case UWBAnchorRadioState::TransmittingPollAck:
                uwbState = UWBAnchorRadioState::WaitingRange;
                timePollAckSent = DW1000Ng::getTransmitTimestamp();
                logger.log(LOG_DEBUG, [this]()
                           { return F("(UWBManager::tick) Ranging session poll response sent, waiting for final range message..."); });
                break;
            case UWBAnchorRadioState::TransmittingRangeReport:
                completeRangingTag();
                logger.log(LOG_DEBUG, [this]()
                           { return F("(UWBManager::tick) Ranging session report sent, waiting for next ranging session..."); });
                break;
            }

            DW1000Ng::startReceive();
        }

        if (receivedAck)
        {
            receivedAck = false;
            size_t respLen = DW1000Ng::getReceivedDataLength();
            byte respData[respLen];
            DW1000Ng::getReceivedData(respData, respLen);

            logger.log(LOG_DEBUG, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::tick) Received data."));
                return buf; });

            if (respData[0] == DATA)
            {
                switch (uwbState)
                {
                case UWBAnchorRadioState::Idle:
                {
                    if (respData[9] == DISCOVERY_TAG_REQ)
                    {
                        scanSession.start();
                        timeDiscoveryReceived = DW1000Ng::getReceiveTimestamp();

                        uint16_t requestingTagShortMacAddress = MacAddress::fromLEShortMacBytes(&respData[7]);

                        logger.log(LOG_DEBUG, [requestingTagShortMacAddress]() -> String128
                                   {
                                        String128 buf;
                                        buf.add(F("(UWBManager::tick) Discovery session started with tag '"));
                                        buf.add(MacAddress::getShortMacStr(requestingTagShortMacAddress));
                                        buf.add(F("'"));
                                        return buf; });

                        scanSession.markPayloadReceived();

                        uwbState = UWBAnchorRadioState::TransmittingDiscoveryResp;
                        transmitDiscoveryResp(&respData[7], discoveryReplyDelayUs);
                        break;
                    }

                    if (respData[9] == RANGING_TAG_POLL)
                    {
                        if (!rangingSession.isIdle())
                        {
                            uint16_t busyTagMac = MacAddress::fromLEShortMacBytes(&respData[7]);

                            logger.log(LOG_WARN, [this, busyTagMac]() -> String128
                                       {
                                            String128 buf;
                                            buf.add(F("(UWBManager::tick) Ignored poll from tag '"));
                                            buf.add(MacAddress::getShortMacStr(busyTagMac));
                                            buf.add(F("' - active ranging session in progress"));
                                            return buf; });
                            break;
                        }
                        rangingSession.start();

                        timePollReceived = DW1000Ng::getReceiveTimestamp();
                        rangingTagShortMacAddress = MacAddress::fromLEShortMacBytes(&respData[7]);

                        logger.log(LOG_DEBUG, [this]() -> String128
                                   {
                                        String128 buf;
                                        buf.add(F("(UWBManager::tick) Ranging session started with tag: '"));
                                        buf.add(MacAddress::getShortMacStr(rangingTagShortMacAddress));
                                        buf.add(F("'"));
                                        return buf; });

                        logger.log(LOG_DEBUG, [this]() -> String128
                                   {
                                        String128 buf;
                                        buf.add(F("(UWBManager::tick) Sending ranging session poll response to tag: '"));
                                        buf.add(MacAddress::getShortMacStr(rangingTagShortMacAddress));
                                        buf.add(F("'"));
                                        return buf; });

                        uwbState = UWBAnchorRadioState::TransmittingPollAck;
                        transmitResponseToPoll(&respData[7], UWB_RANGING_REPLY_DELAY_US);
                        break;
                    }
                }
                case UWBAnchorRadioState::WaitingRange:
                {
                    if (respData[9] == RANGING_TAG_FINAL_RESPONSE_EMBEDDED)
                    {
                        uint64_t timeRangeReceived = DW1000Ng::getReceiveTimestamp();
                        uint16_t requestingTagShortMacAddress = MacAddress::fromLEShortMacBytes(&respData[7]);
                        if (requestingTagShortMacAddress != rangingTagShortMacAddress)
                        {
                            logger.log(LOG_DEBUG, [this, requestingTagShortMacAddress]() -> String128
                                       {
                                            String128 buf;
                                            buf.add(F("(UWBManager::tick) Received final ranging session message from unexpected tag: '"));
                                            buf.add(MacAddress::getShortMacStr(requestingTagShortMacAddress));
                                            buf.add(F("', expected: '"));
                                            buf.add(MacAddress::getShortMacStr(rangingTagShortMacAddress));
                                            buf.add(F("'"));
                                            return buf; });

                            DW1000Ng::startReceive();
                            break;
                        }

                        logger.log(LOG_DEBUG, [this]() -> String128
                                   {
                                        String128 buf;
                                        buf.add(F("(UWBManager::tick) Final ranging session message received from tag: '"));
                                        buf.add(MacAddress::getShortMacStr(rangingTagShortMacAddress));
                                        buf.add(F("'"));
                                        return buf; });

                        uint64_t timePollSent = DW1000NgUtils::bytesAsValue(&respData[10], LENGTH_TIMESTAMP);
                        uint64_t timePollAckReceived = DW1000NgUtils::bytesAsValue(&respData[15], LENGTH_TIMESTAMP);
                        uint64_t timeRangeSent = DW1000NgUtils::bytesAsValue(&respData[20], LENGTH_TIMESTAMP);

                        double distanceMeters = computeRangeAsymmetric(
                            timePollSent,
                            timePollReceived,
                            timePollAckSent,
                            timePollAckReceived,
                            timeRangeSent,
                            timeRangeReceived);

                        distanceMeters = DW1000NgRanging::correctRange(distanceMeters);
                        float range = (distanceMeters * DISTANCE_OF_RADIO_INV);

                        logger.log(LOG_INFO, [this, distanceMeters]() -> String128
                                   {
                                        String128 buf;
                                        buf.add(F("(UWBManager::tick) Ranging session distance calculated for tag '"));
                                        buf.add(MacAddress::getShortMacStr(rangingTagShortMacAddress));
                                        buf.add(F("'. Distance: "));
                                        buf.add(distanceMeters);
                                        return buf; });

                        rangingSession.markPayloadReceived();

                        uwbState = UWBAnchorRadioState::TransmittingRangeReport;
                        transmitRangeReport(&respData[7], range);
                        break;
                    }
                }
                default:
                    DW1000Ng::startReceive();
                    break;
                }
            }
            else
            {
                DW1000Ng::startReceive();
            }
        }

        if (rangingSession.tick() == UWBExchangeSessionState::TimedOut)
        {
            failRangingTag();
        }

        if (scanSession.tick() == UWBExchangeSessionState::TimedOut)
        {
            failScanTag();
        }
    }
}
