#pragma once
#include <vector>
#include "common/include/uwb/UWBManager.h"
#include "UWBAnchorManager.h"
#include "UWBScanAnchorsState.h"
#include "UWBRangingState.h"
#include "UWBAnchorMeasurementDTO.h"

#ifndef UWB_MIN_REQUIRED_ANCHORS_COUNT
#define UWB_MIN_REQUIRED_ANCHORS_COUNT 3
#endif

#ifndef UWB_MAX_ANCHOR_ERRORS_COUNT
#define UWB_MAX_ANCHOR_ERRORS_COUNT 3
#endif

namespace tag
{
    class UWBManager : public common::UWBManager
    {
    public:
        static UWBManager &init(Logger &logger, const MacAddress &mac);

        bool startScanAnchorsAsync();
        UWBScanAnchorsState getScanAnchorsState() const;

        bool startRangingAnchorsAsync();
        std::vector<UWBAnchorMeasurementDTO> getRangingAsyncResults();
        UWBRangingState getRangingState() const;
    
        bool isValidAnchors() const;
        uint8_t getMinRequiredAnchors() const;
        
        void begin() override;
        void tick() override;
        bool isBusy() const override;

    private:
        enum class UWBTagRadioState : uint8_t
        {
            Idle,
            TransmittingPoll,
            WaitingPollAck,
            TransmittingRange,
            WaitingRangeReport,
            TransmittingDiscoveryReq,
            WaitingDiscoveryResp,
            Error
        };

        UWBTagRadioState uwbState;

        UWBAnchorManager anchorManager;

        UWBScanAnchorsState scanAnchorsState;
        UWBExchangeSession scanSession;

        UWBRangingState rangingState;
        UWBExchangeSession rangingSession;

        std::vector<UWBAnchorMeasurementDTO> rangingResults;
        size_t rangingAnchorIndex;
        MacAddress rangingAnchorMacAddress;

        UWBManager(Logger &logger, const MacAddress &mac);

        bool isRadioBusy() const override;
        void reset() override;

        void transmitDiscoveryReq(byte broadcast[]);
        void transmitPoll(byte anchor_address[]);
        void transmitFinalMessage(byte anchor_address[], uint16_t reply_delay, uint64_t timePollSent, uint64_t timeResponseToPollReceived);

        void completeScanAnchors();
        void failScanAnchors();

        // void startRangingCurrentAnchor(uint16_t shortMacAddress);
        void nextRangingAnchor();
        void completeRangingAnchor();
        void failRangingAnchor();
    };
}