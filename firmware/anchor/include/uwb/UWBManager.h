#pragma once
#include "common/include/uwb/UWBManager.h"

#ifndef ANCHOR_UWB_SCAN_REPLY_SLOTS_COUNT
#error "ANCHOR_UWB_SCAN_REPLY_SLOTS_COUNT must be defined in platformio.ini"
#endif

namespace anchor
{
    class UWBManager : public common::UWBManager
    {
    public:
        static UWBManager &init(Logger &logger, const MacAddress &mac);

        void begin() override;
        void tick() override;
        bool isBusy() const override;

    private:
        enum class UWBAnchorRadioState : uint8_t
        {
            Idle,
            TransmittingPollAck,
            WaitingRange,
            TransmittingRangeReport,
            TransmittingDiscoveryResp,
            Error
        };

        UWBAnchorRadioState uwbState;

        UWBExchangeSession scanSession;
        uint16_t discoveryReplyDelayUs;
        uint64_t timeDiscoveryReceived;

        UWBExchangeSession rangingSession;
        uint16_t rangingTagShortMacAddress;
        uint64_t timePollReceived;
        uint64_t timePollAckSent;

        UWBManager(Logger &logger, const MacAddress &mac);

        bool isRadioBusy() const override;
        void reset() override;

        // void transmitDiscoveryResp(byte tag_address[]);
        void transmitDiscoveryResp(byte tag_address[], uint16_t reply_delay);
        void transmitResponseToPoll(byte tag_short_address[], uint16_t reply_delay);
        void transmitRangeReport(byte tag_address[], float distance);

        double computeRangeAsymmetric(
            uint64_t timePollSent,
            uint64_t timePollReceived,
            uint64_t timePollAckSent,
            uint64_t timePollAckReceived,
            uint64_t timeRangeSent,
            uint64_t timeRangeReceived);

        void failRangingTag();
        void completeRangingTag();

        void failScanTag();
        void completeScanTag();
    };
}