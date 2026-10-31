#pragma once
#include "common/include/uwb/UWBManager.h"

#ifndef UWB_SCAN_SESSION_DURATION_MS
#define UWB_SCAN_SESSION_DURATION_MS 4000
#endif

#ifndef UWB_RANGING_SESSION_DURATION_MS
#define UWB_RANGING_SESSION_DURATION_MS 4000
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

        UWBExchangeSession rangingSession;
        uint16_t rangingTagShortMacAddress;
        uint64_t timePollReceived;
        uint64_t timePollAckSent;

        UWBManager(Logger &logger, const MacAddress &mac);

        bool isRadioBusy() const override;
        void reset() override;

        void transmitDiscoveryResp(byte tag_address[]);
        void transmitResponseToPoll(byte tag_short_address[], uint16_t reply_delay);
        void transmitRangeReport(byte tag_address[], float distance);

        void failRangingTag();
        void completeRangingTag();

        void failScanTag();
        void completeScanTag();
    };
}