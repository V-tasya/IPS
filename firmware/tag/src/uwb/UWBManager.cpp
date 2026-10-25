#include "uwb/UWBManager.h"

namespace tag
{
    UWBManager &UWBManager::init(Logger &logger, const MacAddress &mac)
    {
        static UWBManager instance(logger, mac);
        return instance;
    }

    UWBManager::UWBManager(Logger &logger, const MacAddress &mac) : common::UWBManager(logger, mac),
                                                                    anchorManager(3),
                                                                    scanAnchorsState(UWBScanAnchorsState::Idle),
                                                                    scanSession(UWB_SCAN_SESSION_DURATION_MS),
                                                                    rangingState(UWBRangingState::Idle),
                                                                    rangingSession(UWB_RANGING_SESSION_DURATION_MS),
                                                                    rangingResults(),
                                                                    rangingAnchorIndex(0),
                                                                    rangingAnchorShortAddress(0)
    {
    }

    bool UWBManager::startScanAnchorsAsync()
    {
        logger.log(LOG_DEBUG, []() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::startScanAnchorsAsync) Starting asynchronous anchor scan..."));
            return buf; });

        if (isBusy())
        {
            logger.log(LOG_WARN, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::startScanAnchorsAsync) Cannot start anchor scan: UWB is busy."));
                return buf; });
            return false;
        }

        anchorManager.clear();
        scanAnchorsState = UWBScanAnchorsState::Scanning;
        uwbState = UWBRadioState::TransmittingDiscoveryReq;
        transmitDiscoveryReq();

        logger.log(LOG_INFO, []() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::startScanAnchorsAsync) Asynchronous anchor scan started."));
            return buf; });

        return true;
    }

    UWBScanAnchorsState UWBManager::getScanAnchorsState() const
    {
        return scanAnchorsState;
    }

    void UWBManager::transmitDiscoveryReq()
    {
        byte Req[] = {DATA, SHORT_SRC_AND_DEST, DW1000NgRTLS::increaseSequenceNumber(), 0, 0, 0, 0, 0, 0, DISCOVERY_TAG_REQ};
        DW1000Ng::getNetworkId(&Req[3]);
        mac.getShortBroadcast(&Req[5]);
        DW1000Ng::getDeviceAddress(&Req[7]);
        DW1000Ng::setTransmitData(Req, sizeof(Req));
        DW1000Ng::startTransmit();
    }

    void UWBManager::completeScanAnchors()
    {
        scanSession.complete();
        anchorManager.tick();
        scanAnchorsState = UWBScanAnchorsState::Completed;
        uwbState = UWBRadioState::Idle;

        logger.log(LOG_INFO, [this]() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::completeScanAnchors) Anchor scan completed. Discovered anchors count: "));
            buf.add(anchorManager.getActiveCount());
            return buf; });
    }

    void UWBManager::failScanAnchors()
    {
        scanSession.reset();
        anchorManager.clear();
        scanAnchorsState = UWBScanAnchorsState::Error;
        uwbState = UWBRadioState::Idle;

        logger.log(LOG_ERROR, []() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::failScanAnchors) Anchor scan failed (timeout)."));
            return buf; });
    }

    bool UWBManager::startRangingAnchorsAsync()
    {
        logger.log(LOG_DEBUG, []() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::startRangingAnchorsAsync) Starting asynchronous ranging..."));
            return buf; });

        if (isBusy())
        {
            logger.log(LOG_WARN, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::startRangingAnchorsAsync) Cannot start ranging: UWB is busy."));
                return buf; });
            return false;
        }

        if (anchorManager.getActiveCount() == 0)
        {
            logger.log(LOG_WARN, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::startRangingAnchorsAsync) Cannot start ranging: No active anchors available."));
                return buf; });
            return false;
        }

        rangingResults.clear();
        rangingResults.reserve(anchorManager.getActiveCount());
        rangingAnchorIndex = 0;
        rangingState = UWBRangingState::Ranging;

        logger.log(LOG_INFO, [this]() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::startRangingAnchorsAsync) Asynchronous ranging started with "));
            buf.add(anchorManager.getActiveCount());
            buf.add(F(" anchors."));
            return buf; });

        nextRangingAnchor();
        return true;
    }

    std::vector<UWBAnchorMeasurementDTO> UWBManager::getRangingAsyncResults()
    {
        if (rangingState == UWBRangingState::Idle)
        {
            logger.log(LOG_WARN, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::getRangingAsyncResults) Ranging has not been started."));
                return buf; });
            return {};
        }

        if (rangingState == UWBRangingState::Ranging)
        {
            logger.log(LOG_INFO, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::getRangingAsyncResults) Asynchronous ranging is still running."));
                return buf; });
            return {};
        }

        if (rangingState == UWBRangingState::Error)
        {
            logger.log(LOG_ERROR, []() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::getRangingAsyncResults) Asynchronous ranging failed."));
                return buf; });
            return {};
        }

        logger.log(LOG_INFO, [this]() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::getRangingAsyncResults) Returning "));
            buf.add(rangingResults.size());
            buf.add(F(" ranging results."));
            return buf; });

        rangingState = UWBRangingState::Idle;
        return std::move(rangingResults);
    }

    UWBRangingState UWBManager::getRangingState() const
    {
        return rangingState;
    }

    void UWBManager::startRangingCurrentAnchor(uint16_t shortMacAddress)
    {
        logger.log(LOG_DEBUG, [&shortMacAddress]() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::startRangingCurrentAnchor) Transmitting Poll to anchor 0x"));
            buf.add(shortMacAddress, HEX);
            return buf; });

        byte anchorAddress[2];
        anchorAddress[0] = static_cast<byte>(shortMacAddress & 0xFF);
        anchorAddress[1] = static_cast<byte>((shortMacAddress >> 8) & 0xFF); // FIXME: change to DW1000NgUtils::writeValueToBytes

        uwbState = UWBRadioState::TransmittingPoll;
        DW1000NgRTLS::transmitPoll(anchorAddress);
    }

    void UWBManager::nextRangingAnchor()
    {
        if (rangingAnchorIndex >= anchorManager.getActiveCount())
        {
            anchorManager.tick();
            rangingState = UWBRangingState::Completed;
            uwbState = UWBRadioState::Idle;

            logger.log(LOG_INFO, [this]() -> String128
                       {
                String128 buf;
                buf.add(F("(UWBManager::nextRangingAnchor) Ranging session finished. Total measurements: "));
                buf.add(rangingResults.size());
                return buf; });
            return;
        }

        auto anchor = anchorManager.begin() + rangingAnchorIndex;
        rangingAnchorShortAddress = anchor->macAddress.getShortMacAddress();

        startRangingCurrentAnchor(rangingAnchorShortAddress);
    }

    void UWBManager::completeRangingAnchor()
    {
        logger.log(LOG_DEBUG, [this]() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::completeRangingAnchor) Ranging step completed for anchor 0x"));
            buf.add(rangingAnchorShortAddress, HEX);
            return buf; });

        rangingSession.complete();
        ++rangingAnchorIndex;
        nextRangingAnchor();
    }

    void UWBManager::failRangingAnchor()
    {
        logger.log(LOG_WARN, [this]() -> String128
                   {
            String128 buf;
            buf.add(F("(UWBManager::failRangingAnchor) Ranging step timed out for anchor 0x"));
            buf.add(rangingAnchorShortAddress, HEX);
            return buf; });

        rangingSession.reset();
        ++rangingAnchorIndex;
        nextRangingAnchor();
    }

    bool UWBManager::isBusy() const
    {
        return common::UWBManager::isBusy() || scanAnchorsState == UWBScanAnchorsState::Scanning || rangingState == UWBRangingState::Ranging;
    }

    void UWBManager::reset()
    {
        rangingState = UWBRangingState::Idle;
        scanAnchorsState = UWBScanAnchorsState::Idle;

        scanSession.reset();
        rangingSession.reset();
        common::UWBManager::reset();
    }

    void UWBManager::tick()
    {
        common::UWBManager::tick();

        if (uwbState != UWBRadioState::Idle && uwbState != UWBRadioState::Error && sentAck)
        {
            sentAck = false;

            switch (uwbState)
            {
            case UWBRadioState::TransmittingDiscoveryReq:
                uwbState = UWBRadioState::WaitingDiscoveryResp;
                scanSession.start();
                break;
            case UWBRadioState::TransmittingPoll:
                uwbState = UWBRadioState::WaitingPollAck;
                rangingSession.start();
                break;
            case UWBRadioState::TransmittingRange:
                uwbState = UWBRadioState::WaitingRangeReport;
                break;
            }

            DW1000Ng::startReceive();
            return;
        }

        if (uwbState != UWBRadioState::Idle && uwbState != UWBRadioState::Error && receivedAck)
        {
            receivedAck = false;
            size_t respLen = DW1000Ng::getReceivedDataLength();
            byte respData[respLen];
            DW1000Ng::getReceivedData(respData, respLen);

            if (respData[0] == DATA)
            {
                switch (uwbState)
                {
                case UWBRadioState::WaitingDiscoveryResp:
                {
                    if (respData[9] == DISCOVERY_FINISHED)
                    {
                        logger.log(LOG_DEBUG, []() -> String128
                                   {
                            String128 buf;
                            buf.add(F("(UWBManager::tick) Discovery response received from anchor."));
                            return buf; });

                        scanSession.responseReceived();
                        anchorManager.create(&respData[10]);
                        return;
                    }
                    break;
                }
                case UWBRadioState::WaitingPollAck:
                    if (respData[9] == ACTIVITY_CONTROL && respData[10] == RANGING_CONTINUE)
                    {
                        uint16_t anchorShortAddress = (static_cast<uint16_t>(respData[6]) << 8) | respData[5];
                        if (anchorShortAddress != rangingAnchorShortAddress)
                        {
                            return;
                        }

                        logger.log(LOG_DEBUG, [&anchorShortAddress]() -> String128
                                   {
                            String128 buf;
                            buf.add(F("(UWBManager::tick) Poll ACK received from anchor 0x"));
                            buf.add(anchorShortAddress, HEX);
                            return buf; });

                        uint64_t pollAckReceivedTimestamp = DW1000Ng::getReceiveTimestamp();
                        uint64_t pollSentTimestamp = DW1000Ng::getTransmitTimestamp();

                        byte anchorAddress[2];
                        anchorAddress[0] = static_cast<byte>(rangingAnchorShortAddress & 0xFF);
                        anchorAddress[1] = static_cast<byte>((rangingAnchorShortAddress >> 8) & 0xFF); // FIXME: change to DW1000NgUtils::writeValueToBytes

                        uwbState = UWBRadioState::TransmittingRange;
                        DW1000NgRTLS::transmitFinalMessage(anchorAddress, 1500, pollSentTimestamp, pollAckReceivedTimestamp);
                        return;
                    }
                    break;
                case UWBRadioState::WaitingRangeReport:
                    if (respData[9] == ACTIVITY_CONTROL && respData[10] == ACTIVITY_FINISHED)
                    {
                        uint16_t anchorShortAddress = (static_cast<uint16_t>(respData[6]) << 8) | respData[5];
                        if (anchorShortAddress != rangingAnchorShortAddress)
                        {
                            return;
                        }

                        rangingSession.responseReceived();
                        anchorManager.update(anchorShortAddress);

                        float distance;
                        memcpy(&distance, &respData[11], sizeof(float));

                        logger.log(LOG_DEBUG, [&anchorShortAddress, &distance]() -> String128
                                   {
                            String128 buf;
                            buf.add(F("(UWBManager::tick) Range report received from anchor 0x"));
                            buf.add(anchorShortAddress, HEX);
                            buf.add(F(", distance: "));
                            buf.add(distance);
                            buf.add(F(" m"));
                            return buf; });

                        rangingResults.emplace_back(anchorManager.getMacAddress(rangingAnchorShortAddress), distance, 0.0f, 0.0f); // TODO: Add rssi and fpp values

                        completeRangingAnchor();
                        return;
                    }
                    break;
                default:
                    break;
                }
            }
        }

        if (scanSession.tick() == UWBResponseSessionState::TimedOut)
        {
            if (scanSession.hasResponse())
            {
                completeScanAnchors();
            }
            else
            {
                failScanAnchors();
            }
        }

        if (rangingSession.tick() == UWBResponseSessionState::TimedOut)
        {
            failRangingAnchor();
        }
    }
}
