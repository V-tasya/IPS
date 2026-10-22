#pragma once
#include "common/include/uwb/UWBManager.h"
#include <vector>
#include "UWBAnchorManager.h"
#include "UWBResponseSession.h"
#include "UWBScanAnchorsState.h"
#include "UWBRangingState.h"
#include "UWBAnchorMeasurementDTO.h"

#ifndef UWB_SCAN_SESSION_DURATION_MS
#define UWB_SCAN_SESSION_DURATION_MS 4000
#endif

#ifndef UWB_RANGING_SESSION_DURATION_MS
#define UWB_RANGING_SESSION_DURATION_MS 4000
#endif

namespace tag
{

    class UWBManager : public common::UWBManager
    {
    public:
        static UWBManager &init(Logger &logger, const MacAddress &mac);

        bool startRangingAsync();
        UWBAnchorMeasurementDTO getRangingAsyncResults() const;
        UWBRangingState getRangingState() const;

        bool startScanAnchorsAsync();
        UWBScanAnchorsState getScanAnchorsState() const;

        bool isBusy() const override;
        void tick() override;

    private:
        UWBAnchorManager anchorManager;

        UWBScanAnchorsState scanAnchorsState;
        UWBResponseSession scanSession;

        UWBRangingState rangingState;
        UWBResponseSession rangingSession;

        size_t rangingAnchorIndex;
        uint16_t rangingAnchorShortAddress;
        // uint64_t pollSentTimestamp;
        // uint64_t pollAckReceivedTimestamp;

        UWBManager(Logger &logger, const MacAddress &mac);

        void transmitDiscoveryReq();
        void reset() override;

        void completeScanAnchors();
        void failScanAnchors();

        void completeRangingAnchor();
        void failRangingAnchor();

        void startRangingCurrentAnchor(uint16_t shortMacAddress);
        void nextRangingAnchor();
    };
}