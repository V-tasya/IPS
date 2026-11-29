#include "uwb/UWBManager.h"

namespace tag
{
    const gtl::stack_static<UWBAnchorMeasurementDTO, TAG_UWB_ANCHORS_MAX> UWBManager::rangingEmptyResults{};

    UWBManager &UWBManager::init(Logger &logger, const MacAddress &mac)
    {
        static UWBManager instance(logger, mac);
        return instance;
    }

    UWBManager::UWBManager(Logger &logger, const MacAddress &mac) : common::UWBManager(logger, mac),
                                                                    uwbState(UWBTagRadioState::Idle),
                                                                    anchorManager(TAG_UWB_MAX_ANCHOR_ERRORS,
                                                                                  TAG_UWB_MIN_REQUIRED_ANCHORS),
                                                                    scanAnchorsState(UWBScanAnchorsState::Idle),
                                                                    scanSession(UWB_SCAN_SESSION_TIMEOUT_MS),
                                                                    rangingState(UWBRangingState::Idle),
                                                                    rangingSession(UWB_RANGING_SESSION_TIMEOUT_MS),
                                                                    rangingResults(),
                                                                    rangingAnchorIndex(0),
                                                                    rangingAnchorMacAddress()
    {
    }

    void UWBManager::transmitDiscoveryReq(byte broadcast[])
    {
        byte Req[] = {DATA, SHORT_SRC_AND_DEST, DW1000NgRTLS::increaseSequenceNumber(), 0, 0, 0, 0, 0, 0, DISCOVERY_TAG_REQ};
        DW1000Ng::getNetworkId(&Req[3]);
        memcpy(&Req[5], broadcast, 2);
        DW1000Ng::getDeviceAddress(&Req[7]);
        DW1000Ng::setTransmitData(Req, sizeof(Req));
        DW1000Ng::startTransmit();
    }

    void UWBManager::transmitPoll(byte anchor_address[])
    {
        byte Poll[] = {DATA, SHORT_SRC_AND_DEST, DW1000NgRTLS::increaseSequenceNumber(), 0, 0, 0, 0, 0, 0, RANGING_TAG_POLL};
        DW1000Ng::getNetworkId(&Poll[3]);
        memcpy(&Poll[5], anchor_address, 2);
        DW1000Ng::getDeviceAddress(&Poll[7]);
        DW1000Ng::setTransmitData(Poll, sizeof(Poll));
        DW1000Ng::startTransmit();
    }

    void UWBManager::transmitFinalMessage(byte anchor_address[], uint16_t reply_delay, uint64_t timePollSent, uint64_t timeResponseToPollReceived)
    {
        byte futureTimeBytes[LENGTH_TIMESTAMP];

        uint64_t timeFinalMessageSent = DW1000Ng::getSystemTimestamp();
        timeFinalMessageSent += DW1000NgTime::microsecondsToUWBTime(reply_delay);
        DW1000NgUtils::writeValueToBytes(futureTimeBytes, timeFinalMessageSent, LENGTH_TIMESTAMP);
        DW1000Ng::setDelayedTRX(futureTimeBytes);
        timeFinalMessageSent += DW1000Ng::getTxAntennaDelay();

        byte finalMessage[] = {DATA, SHORT_SRC_AND_DEST, DW1000NgRTLS::increaseSequenceNumber(), 0, 0, 0, 0, 0, 0, RANGING_TAG_FINAL_RESPONSE_EMBEDDED,
                               0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0};

        DW1000Ng::getNetworkId(&finalMessage[3]);
        memcpy(&finalMessage[5], anchor_address, 2);
        DW1000Ng::getDeviceAddress(&finalMessage[7]);

        DW1000NgUtils::writeValueToBytes(finalMessage + 10, timePollSent, LENGTH_TIMESTAMP);
        DW1000NgUtils::writeValueToBytes(finalMessage + 15, timeResponseToPollReceived, LENGTH_TIMESTAMP);
        DW1000NgUtils::writeValueToBytes(finalMessage + 20, timeFinalMessageSent, LENGTH_TIMESTAMP);
        DW1000Ng::setTransmitData(finalMessage, sizeof(finalMessage));
        DW1000Ng::startTransmit(TransmitMode::DELAYED);
    }

    bool UWBManager::startScanAnchorsAsync()
    {
        logger.log(LOG_DEBUG, []() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::startScanAnchorsAsync) Starting anchor scan cycle..."));
            return buf; });

        if (isBusy())
        {
            logger.log(LOG_WARN, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::startScanAnchorsAsync) Cannot start anchor scan cycle: UWB is busy."));
                return buf; });

            return false;
        }

        // anchorManager.clear();
        scanSession.start();
        scanAnchorsState = UWBScanAnchorsState::Scanning;

        byte broadcastAddress[2];
        MacAddress::toLEShortMacBytes(broadcastAddress, mac.getShortBroadcastAddress());

        logger.log(LOG_DEBUG, [this]() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::startScanAnchorsAsync) Transmitting discovery request to broadcast address: '"));
            buf.add(mac.getShortBroadcastStr());
            buf.add(F("'"));
            return buf; });

        uwbState = UWBTagRadioState::TransmittingDiscoveryReq;
        transmitDiscoveryReq(broadcastAddress);

        logger.log(LOG_INFO, []() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::startScanAnchorsAsync) Anchor scan cycle started."));
            return buf; });

        return true;
    }

    UWBScanAnchorsState UWBManager::getScanAnchorsState() const
    {
        return scanAnchorsState;
    }

    void UWBManager::getScanAsyncResults()
    {
        if (scanAnchorsState == UWBScanAnchorsState::Idle)
        {
            logger.log(LOG_WARN, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::getScanAsyncResults) Anchor scan cycle has not been started."));
                return buf; });
            return;
        }

        if (scanAnchorsState == UWBScanAnchorsState::Scanning)
        {
            logger.log(LOG_WARN, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::getScanAsyncResults) Anchor scan cycle is still running."));
                return buf; });
            return;
        }

        if (scanAnchorsState == UWBScanAnchorsState::Error)
        {
            logger.log(LOG_ERROR, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::getScanAsyncResults) Anchor scan cycle failed."));
                return buf; });
            scanAnchorsState = UWBScanAnchorsState::Idle;
            return;
        }

        logger.log(LOG_INFO, [this]() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::getScanAsyncResults) Anchor scan cycle completed. Active anchors: '"));
            buf.add(anchorManager.getActiveCount());
            buf.add(F("'"));
            return buf; });

        scanAnchorsState = UWBScanAnchorsState::Idle;
    }

    void UWBManager::completeScanAnchors()
    {
        scanSession.complete();
        anchorManager.tick();

        const auto activeCount = anchorManager.getActiveCount();

        scanAnchorsState = UWBScanAnchorsState::Completed;
        uwbState = UWBTagRadioState::Idle;

        logger.log(LOG_INFO, [this, activeCount]() -> String128
                   {
                   String128 buf;
                   buf.add(F("(UWBManager::completeScanAnchors) Anchor scan cycle completed. Active anchors: '"));
                   buf.add(activeCount);
                   buf.add(F("'"));
                   return buf; });

        if (activeCount > 0)
        {
            logger.log(LOG_DEBUG, [this, activeCount]() -> String256
                       {
            String256 buf;
            buf.add(F("(UWBManager::completeScanAnchors) Anchor scan cycle completed. Total active anchors: '"));
            buf.add(activeCount);       
            buf.add(F("'\nAnchor list:\n"));   

            for (const auto& anchor : anchorManager)
            {
                buf.add(F("Mac: '"));
                buf.add(anchor.macAddress.getEUI48Str());
                buf.add(F("'\nShortMac: '"));
                buf.add(anchor.macAddress.getShortMacStr());
                buf.add(F("'\n\n")); 
            }

            return buf; });
        }

        DW1000Ng::forceTRxOff();
    }

    void UWBManager::failScanAnchors()
    {
        scanSession.reset();
        anchorManager.tick();

        const auto activeCount = anchorManager.getActiveCount();

        scanAnchorsState = UWBScanAnchorsState::Error;
        uwbState = UWBTagRadioState::Idle;

        logger.log(LOG_ERROR, [this, activeCount]() -> String128
                   {
                   String128 buf;
                   buf.add(F("(UWBManager::failScanAnchors) Anchor scan cycle failed (timeout). Active anchors: '"));
                   buf.add(activeCount);
                   buf.add(F("'"));
                   return buf; });

        if (activeCount > 0)
        {
            logger.log(LOG_DEBUG, [this, activeCount]() -> String256
                       {
            String256 buf;
            buf.add(F("(UWBManager::failScanAnchors) Anchor scan cycle failed (timeout). Total active anchors: '"));
            buf.add(activeCount);       
            buf.add(F("'\nAnchor list:\n"));     

            for (const auto& anchor : anchorManager)
            {
                buf.add(F("Mac: '"));
                buf.add(anchor.macAddress.getEUI48Str());
                buf.add(F("'\nShortMac: '"));
                buf.add(anchor.macAddress.getShortMacStr());
                buf.add(F("'\n\n"));
            }

            return buf; });
        }

        // interruptFlag = false;
        // DW1000Ng::interruptServiceRoutine();
        DW1000Ng::forceTRxOff();
    }

    bool UWBManager::startRangingAnchorsAsync()
    {
        logger.log(LOG_DEBUG, []() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::startRangingAnchorsAsync) Starting ranging cycle..."));
            return buf; });

        if (isBusy())
        {
            logger.log(LOG_WARN, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::startRangingAnchorsAsync) Cannot start ranging cycle: UWB is busy."));
                return buf; });
            return false;
        }

        if (anchorManager.getActiveCount() == 0)
        {
            logger.log(LOG_WARN, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::startRangingAnchorsAsync) Cannot start ranging cycle: no active anchors available."));
                return buf; });
            return false;
        }

        rangingResults.clear();
        rangingAnchorIndex = 0;
        rangingAnchorMacAddress = MacAddress();

        rangingState = UWBRangingState::Ranging;

        logger.log(LOG_INFO, [this]() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::startRangingAnchorsAsync) Ranging cycle started with "));
            buf.add(anchorManager.getActiveCount());
            buf.add(F(" anchors."));
            return buf; });

        nextRangingAnchor();
        return true;
    }

    const gtl::stack_static<UWBAnchorMeasurementDTO, TAG_UWB_ANCHORS_MAX> &UWBManager::getRangingAsyncResults()
    {
        if (rangingState == UWBRangingState::Idle)
        {
            logger.log(LOG_WARN, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::getRangingAsyncResults) Ranging cycle has not been started."));
                return buf; });
            return rangingEmptyResults;
        }

        if (rangingState == UWBRangingState::Ranging)
        {
            logger.log(LOG_WARN, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::getRangingAsyncResults) Ranging cycle is still running."));
                return buf; });
            return rangingEmptyResults;
        }

        if (rangingState == UWBRangingState::Error)
        {
            logger.log(LOG_ERROR, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::getRangingAsyncResults) Ranging cycle failed."));
                return buf; });
            rangingState = UWBRangingState::Idle;
            return rangingEmptyResults;
        }

        logger.log(LOG_INFO, [this]() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::getRangingAsyncResults) Returning "));
            buf.add(rangingResults.length());
            buf.add(F(" ranging results."));
            return buf; });

        rangingState = UWBRangingState::Idle;
        return rangingResults;
    }

    UWBRangingState UWBManager::getRangingState() const
    {
        return rangingState;
    }

    void UWBManager::nextRangingAnchor()
    {
        if (rangingAnchorIndex >= anchorManager.getActiveCount())
        {
            anchorManager.tick();

            const auto resultsCount = rangingResults.length();
            const bool isSuccess = (resultsCount > 0);

            rangingState = isSuccess ? UWBRangingState::Completed : UWBRangingState::Error;
            uwbState = UWBTagRadioState::Idle;

            logger.log(isSuccess ? LOG_INFO : LOG_ERROR, [this, resultsCount, isSuccess]() -> String128
                       {
            String128 buf;
            if (isSuccess)
            {
                buf.add(F("(UWBManager::nextRangingAnchor) Ranging cycle completed. Successful anchor sessions: '"));
                buf.add(resultsCount);
                buf.add(F("'"));
            }
            else
            {
                buf.add(F("(UWBManager::nextRangingAnchor) Ranging cycle failed: no valid anchor session responses received."));
            }
            return buf; });

            if (isSuccess)
            {
                logger.log(LOG_DEBUG, [this]() -> String256
                           {
                String256 buf;
                buf.add(F("Ranging cycle results:\n"));

                for (size_t i = 0; i < rangingResults.length(); ++i)
                {
                    const auto& result = rangingResults[i];
                    buf.add(F("Mac: '"));
                    buf.add(result.macAddress.getEUI48Str());
                    buf.add(F("'\nShortMac: '"));
                    buf.add(result.macAddress.getShortMacStr());
                    buf.add(F("'\nDistance: '"));
                    buf.add(result.distance);
                    buf.add(F(" m'\n\n"));
                }
                return buf; });
            }
            return;
        }

        rangingSession.start();

        rangingAnchorMacAddress = (anchorManager.begin() + rangingAnchorIndex)->macAddress;

        byte anchorAddress[2];
        MacAddress::toLEShortMacBytes(anchorAddress, rangingAnchorMacAddress.getShortMacAddress());

        logger.log(LOG_DEBUG, [this]() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::nextRangingAnchor) Transmitting poll to anchor: '"));
            buf.add(rangingAnchorMacAddress.getShortMacStr());
            buf.add(F("'"));
            return buf; });

        uwbState = UWBTagRadioState::TransmittingPoll;
        transmitPoll(anchorAddress);
    }

    void UWBManager::completeRangingAnchor()
    {
        rangingSession.complete();
        rangingSession.reset();

        logger.log(LOG_DEBUG, [this]() -> String128
                   {
        String128 buf;
        buf.add(F("(UWBManager::completeRangingAnchor) Ranging session completed with anchor: ShortMac: '"));
        buf.add(rangingAnchorMacAddress.getShortMacStr());
        buf.add(F("'"));
        return buf; });

        ++rangingAnchorIndex;
        nextRangingAnchor();
    }

    void UWBManager::failRangingAnchor()
    {
        rangingSession.reset();
        logger.log(LOG_WARN, [this]() -> String128
                   {
        String128 buf;
        buf.add(F("(UWBManager::failRangingAnchor) Ranging session failed (timeout) with anchor: ShortMac='"));
        buf.add(rangingAnchorMacAddress.getShortMacStr());
        buf.add(F("'"));
        return buf; });

        // interruptFlag = false;
        // DW1000Ng::interruptServiceRoutine();
        DW1000Ng::forceTRxOff();

        ++rangingAnchorIndex;
        nextRangingAnchor();
    }

    bool UWBManager::isValidAnchors() const
    {
        return anchorManager.isValid();
    }

    uint8_t UWBManager::getMinRequiredAnchors() const
    {
        return anchorManager.getMinRequiredCount();
    }

    bool UWBManager::isBusy() const
    {
        return isRadioBusy() || scanAnchorsState == UWBScanAnchorsState::Scanning || rangingState == UWBRangingState::Ranging;
    }

    bool UWBManager::isRadioBusy() const
    {
        return (uwbState != UWBTagRadioState::Idle && uwbState != UWBTagRadioState::Error);
    }

    void UWBManager::reset()
    {
        logger.log(LOG_INFO, []() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::reset) Resetting UWBmanager."));
            return buf; });

        uwbState = UWBTagRadioState::Idle;
        rangingState = UWBRangingState::Idle;
        scanAnchorsState = UWBScanAnchorsState::Idle;

        scanSession.reset();
        rangingSession.reset();
        anchorManager.clear();
        common::UWBManager::reset();
        DW1000Ng::forceTRxOff();
    }

    void UWBManager::begin()
    {
        common::UWBManager::begin();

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
            case UWBTagRadioState::TransmittingDiscoveryReq:
                uwbState = UWBTagRadioState::WaitingDiscoveryResp;
                logger.log(LOG_DEBUG, []()
                           { return F("(UWBManager::tick) Discovery request sent, waiting for discovery response..."); });
                break;
            case UWBTagRadioState::TransmittingPoll:
                uwbState = UWBTagRadioState::WaitingPollAck;
                logger.log(LOG_DEBUG, []()
                           { return F("(UWBManager::tick) Poll sent, waiting for poll ACK..."); });
                break;
            case UWBTagRadioState::TransmittingRange:
                uwbState = UWBTagRadioState::WaitingRangeReport;
                logger.log(LOG_DEBUG, []()
                           { return F("(UWBManager::tick) Final message sent, waiting for range report..."); });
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

            logger.log(LOG_DEBUG, [this]() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::tick) Received data"));
                return buf; });

            if (respData[0] == DATA)
            {
                switch (uwbState)
                {
                case UWBTagRadioState::WaitingDiscoveryResp:
                {
                    if (respData[9] == ACTIVITY_CONTROL && respData[10] == DISCOVERY_FINISHED)
                    {
                        logger.log(LOG_DEBUG, []() -> String128
                                   {
                            String128 buf;
                            buf.add(F("(UWBManager::tick) Discovery response received from anchor."));
                            return buf; });

                        scanSession.markPayloadReceived();
                        anchorManager.create(&respData[11]);
                        DW1000Ng::startReceive();
                        break;
                    }
                }
                case UWBTagRadioState::WaitingPollAck:
                {
                    if (respData[9] == ACTIVITY_CONTROL && respData[10] == RANGING_CONTINUE)
                    {
                        uint64_t timePollSent = DW1000Ng::getTransmitTimestamp();
                        uint64_t timePollAckReceived = DW1000Ng::getReceiveTimestamp();

                        uint16_t responseAnchorShortMacAddress = MacAddress::fromLEShortMacBytes(&respData[7]);
                        if (responseAnchorShortMacAddress != rangingAnchorMacAddress.getShortMacAddress())
                        {
                            logger.log(LOG_DEBUG, [this, responseAnchorShortMacAddress]() -> String128
                                       {
                                String128 buf;
                                buf.add(F("(UWBManager::tick) Received Poll ACK from unexpected anchor: '"));
                                buf.add(MacAddress::getShortMacStr(responseAnchorShortMacAddress));
                                buf.add(F("', expected: '"));
                                buf.add(rangingAnchorMacAddress.getShortMacStr());
                                buf.add(F("'"));
                                return buf; });
                                
                            DW1000Ng::startReceive();
                            break;
                        }

                        logger.log(LOG_DEBUG, [this]() -> String128
                                   {
                            String128 buf;
                            buf.add(F("(UWBManager::tick) Poll ACK received from anchor: '"));
                            buf.add(rangingAnchorMacAddress.getShortMacStr());
                            buf.add(F("'"));
                            return buf; });

                        logger.log(LOG_DEBUG, [this]() -> String128
                                   {
                            String128 buf;
                            buf.add(F("(UWBManager::tick) Transmitting final message to anchor: '"));
                            buf.add(rangingAnchorMacAddress.getShortMacStr());
                            buf.add(F("'"));
                            return buf; });

                        uwbState = UWBTagRadioState::TransmittingRange;
                        transmitFinalMessage(&respData[7], UWB_RANGING_REPLY_DELAY_US, timePollSent, timePollAckReceived);
                        break;
                    }
                }
                case UWBTagRadioState::WaitingRangeReport:
                {
                    if (respData[9] == ACTIVITY_CONTROL && respData[10] == ACTIVITY_FINISHED)
                    {
                        uint16_t responseAnchorShortMacAddress = MacAddress::fromLEShortMacBytes(&respData[7]);
                        if (responseAnchorShortMacAddress != rangingAnchorMacAddress.getShortMacAddress())
                        {
                            logger.log(LOG_DEBUG, [this, responseAnchorShortMacAddress]() -> String128
                                       {
                                String128 buf;
                                buf.add(F("(UWBManager::tick) Received range report from unexpected anchor: '"));
                                buf.add(MacAddress::getShortMacStr(responseAnchorShortMacAddress));
                                buf.add(F("', expected: '"));
                                buf.add(rangingAnchorMacAddress.getShortMacStr());
                                buf.add(F("'"));
                                return buf; });
                            
                            DW1000Ng::startReceive();
                            break;
                        }

                        logger.log(LOG_DEBUG, [this]() -> String128
                                   {
                            String128 buf;
                            buf.add(F("(UWBManager::tick) Range report received from anchor: '"));
                            buf.add(rangingAnchorMacAddress.getShortMacStr());
                            buf.add(F("'"));
                            return buf; });

                        rangingSession.markPayloadReceived();
                        anchorManager.update(rangingAnchorMacAddress.getShortMacAddress());

                        float range;
                        memcpy(&range, &respData[11], sizeof(float));
                        float distanceMeters = range * DISTANCE_OF_RADIO;
                        float rxPower = DW1000Ng::getReceivePower();
                        float fpPower = DW1000Ng::getFirstPathPower();

                        logger.log(LOG_DEBUG, [this, distanceMeters, rxPower, fpPower]() -> String256
                                   {
                            String256 buf;
                            buf.add(F("(UWBManager::tick) Distance measurement from anchor '"));
                            buf.add(rangingAnchorMacAddress.getShortMacStr());
                            buf.add(F("': '"));
                            buf.add(distanceMeters);
                            buf.add(F("' meters"));
                            buf.add(F(", RX power: '"));
                            buf.add(rxPower);
                            buf.add(F("' dBm"));
                            buf.add(F(", FP power: '"));
                            buf.add(fpPower);
                            buf.add(F("' dBm"));
                            return buf; });
                        if (rangingResults.canAdd())
                        {
                            rangingResults.push(UWBAnchorMeasurementDTO{rangingAnchorMacAddress, distanceMeters, rxPower, fpPower});
                        }
                        completeRangingAnchor();
                        break;
                    }
                }
                default:
                    break;
                }
            }
        }

        if (scanSession.tick() == UWBExchangeSessionState::TimedOut)
        {
            if (scanSession.hasPayload())
            {
                completeScanAnchors();
            }
            else
            {
                failScanAnchors();
            }
        }

        if (rangingSession.tick() == UWBExchangeSessionState::TimedOut)
        {
            failRangingAnchor();
        }
    }
}
