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
                                                                    rangingAnchorIndex(0),
                                                                    rangingAnchorShortAddress(0)
    // pollSentTimestamp(0),
    // pollAckReceivedTimestamp(0)
    {
    }

    bool UWBManager::startRangingAsync()
    {
        if (isBusy() || anchorManager.getActiveCount() == 0)
        {
            return false;
        }

        rangingAnchorIndex = 0;
        rangingState = UWBRangingState::Ranging;
        nextRangingAnchor();
        return true;
    }

    void UWBManager::startRangingCurrentAnchor(uint16_t shortMacAddress)
    {
        byte anchorAddress[2];
        anchorAddress[0] = static_cast<byte>(shortMacAddress >> 8);
        anchorAddress[1] = static_cast<byte>(shortMacAddress & 0xFF);

        uwbState = UWBState::TransmittingPoll;
        DW1000NgRTLS::transmitPoll(anchorAddress);
    }

    void UWBManager::nextRangingAnchor()
    {
        if (rangingAnchorIndex >= anchorManager.getActiveCount())
        {
            anchorManager.tick();
            rangingState = UWBRangingState::Completed;
            uwbState = UWBState::Idle;
            return;
        }

        auto anchor = anchorManager.begin() + rangingAnchorIndex;
        rangingAnchorShortAddress = anchor->shortMacAddress;

        startRangingCurrentAnchor(rangingAnchorShortAddress);
    }

    void UWBManager::completeRangingAnchor()
    {
        rangingSession.complete();
        ++rangingAnchorIndex;
        nextRangingAnchor();
    }

    void UWBManager::failRangingAnchor()
    {
        rangingSession.reset();
        ++rangingAnchorIndex;
        nextRangingAnchor();
    }

    bool UWBManager::startScanAnchorsAsync()
    {
        if (isBusy())
        {
            return false;
        }

        anchorManager.clear();
        scanAnchorsState = UWBScanAnchorsState::Scanning;
        uwbState = UWBState::TransmittingDiscoveryReq;
        transmitDiscoveryReq();
        return true;
    }

    UWBScanAnchorsState UWBManager::getScanAnchorsState() const
    {
        return scanAnchorsState;
    }

    UWBRangingState UWBManager::getRangingState() const
    {
        return rangingState;
    }

    void UWBManager::completeScanAnchors()
    {
        scanSession.complete();
        anchorManager.tick();
        scanAnchorsState = UWBScanAnchorsState::Completed;
        uwbState = UWBState::Idle;
    }

    void UWBManager::failScanAnchors()
    {
        scanSession.reset();
        anchorManager.clear();
        scanAnchorsState = UWBScanAnchorsState::Error;
        uwbState = UWBState::Idle;
    }

    bool UWBManager::isBusy() const
    {
        return common::UWBManager::isBusy() || scanAnchorsState == UWBScanAnchorsState::Scanning || rangingState == UWBRangingState::Ranging;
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

        if (uwbState != UWBState::Idle && uwbState != UWBState::Error && sentAck)
        {
            sentAck = false;

            switch (uwbState)
            {
            case UWBState::TransmittingDiscoveryReq:
                uwbState = UWBState::WaitingDiscoveryResp;
                scanSession.start();
                break;
            case UWBState::TransmittingPoll:
                uwbState = UWBState::WaitingPollAck;
                rangingSession.start();
                break;
            case UWBState::TransmittingRange:
                uwbState = UWBState::WaitingRangeReport;
                break;
            }

            DW1000Ng::startReceive();
            return;
        }

        if (uwbState != UWBState::Idle && uwbState != UWBState::Error && receivedAck)
        {
            receivedAck = false;
            size_t respLen = DW1000Ng::getReceivedDataLength();
            byte respData[respLen];
            DW1000Ng::getReceivedData(respData, respLen);

            if (respData[0] == DATA)
            {
                switch (uwbState)
                {
                case UWBState::WaitingDiscoveryResp:
                {
                    uint16_t anhorShortAddress = (static_cast<uint16_t>(respData[5]) << 8) | respData[6];
                    if (respData[9] == DISCOVERY_FINISHED)
                    {
                        scanSession.responseReceived();
                        anchorManager.update(anhorShortAddress);
                        return;
                    }
                    break;
                }
                case UWBState::WaitingPollAck:
                    if (respData[9] == ACTIVITY_CONTROL && respData[10] == RANGING_CONTINUE)
                    {
                        uint16_t anhorShortAddress = (static_cast<uint16_t>(respData[5]) << 8) | respData[6];
                        if (anhorShortAddress != rangingAnchorShortAddress)
                        {
                            return;
                        }

                        uint64_t pollAckReceivedTimestamp = DW1000Ng::getReceiveTimestamp();
                        uint64_t pollSentTimestamp = DW1000Ng::getTransmitTimestamp();

                        byte anchorShortAddressArray[2];
                        anchorShortAddressArray[0] = static_cast<byte>(anhorShortAddress >> 8);   // MSB (0xAB)
                        anchorShortAddressArray[1] = static_cast<byte>(anhorShortAddress & 0xFF); // LSB (0xCD)

                        uwbState = UWBState::TransmittingRange;
                        DW1000NgRTLS::transmitFinalMessage(anchorShortAddressArray, 1500, pollSentTimestamp, pollAckReceivedTimestamp);
                        return;
                    }
                    break;
                case UWBState::WaitingRangeReport:
                    if (respData[9] == ACTIVITY_CONTROL && respData[10] == ACTIVITY_FINISHED)
                    {
                        uint16_t anhorShortAddress = (static_cast<uint16_t>(respData[5]) << 8) | respData[6];
                        if (anhorShortAddress != rangingAnchorShortAddress)
                        {
                            return;
                        }

                        rangingSession.responseReceived();
                        anchorManager.update(rangingAnchorShortAddress);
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
