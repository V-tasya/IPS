#pragma once
#include "common/include/uwb/UWBManager.h"
#include <GTL.h>
#include "UWBAnchorManager.h"
#include "UWBScanAnchorsState.h"
#include "UWBRangingState.h"
#include "UWBAnchorMeasurementDTO.h"

#ifndef TAG_UWB_MIN_REQUIRED_ANCHORS
#error "TAG_UWB_MIN_REQUIRED_ANCHORS must be defined in platformio.ini"
#endif

#ifndef TAG_UWB_MAX_ANCHOR_ERRORS
#error "TAG_UWB_MAX_ANCHOR_ERRORS must be defined in platformio.ini"
#endif

#ifndef TAG_UWB_ANCHORS_MAX
#error "TAG_UWB_ANCHORS_MAX must be defined in platformio.ini"
#endif

namespace tag
{
    class UWBManager : public common::UWBManager
    {
    public:
        static UWBManager &init(Logger &logger, const MacAddress &mac);

        bool startScanAnchorsAsync();
        UWBScanAnchorsState getScanAnchorsState() const;
        void getScanAsyncResults();

        bool startRangingAnchorsAsync();
        const gtl::stack_static<UWBAnchorMeasurementDTO, TAG_UWB_ANCHORS_MAX> &getRangingAsyncResults();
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

        gtl::stack_static<UWBAnchorMeasurementDTO, TAG_UWB_ANCHORS_MAX> rangingResults;
        static const gtl::stack_static<UWBAnchorMeasurementDTO, TAG_UWB_ANCHORS_MAX> rangingEmptyResults;
        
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