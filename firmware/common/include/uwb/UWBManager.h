#pragma once
#include <Arduino.h>
#include <SPI.h>
#include <DW1000Ng.hpp>
#include <DW1000NgUtils.hpp>
#include <DW1000NgTime.hpp>
#include <DW1000NgConstants.hpp>
#include <DW1000NgRTLS.hpp>
#include <GTimer.h>
#include "common/include/logger/Logger.h"
#include "common/include/types/MacAddress.h"

#ifndef PIN_RST
#define PIN_RST 9
#endif

#ifndef PIN_IRQ
#define PIN_IRQ 2
#endif

#ifndef PIN_SS
#define PIN_SS SS
#endif

#ifndef NET_ID
#define NET_ID 10
#endif

#ifndef ANTEN_DELAY
#define ANTEN_DELAY 16436
#endif

#ifndef UWB_RECONNECT_INTERVAL_MS
#define UWB_RECONNECT_INTERVAL_MS 4000
#endif

namespace common
{
    class UWBManager
    {
    public:
        virtual ~UWBManager() = default;

        virtual void begin();
        virtual void tick();
        virtual bool isBusy() const;

    protected:
        enum class UWBRadioState : uint8_t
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

        /* Function code */
        inline constexpr static byte DISCOVERY_TAG_REQ = 0x30;
        // Activity codes
        inline constexpr static byte DISCOVERY_FINISHED = 0x03;

        inline constexpr static device_configuration_t DEFAULT_CONFIG = {
            false,
            true,
            true,
            true,
            false,
            SFDMode::STANDARD_SFD,
            Channel::CHANNEL_5,
            DataRate::RATE_850KBPS,
            PulseFrequency::FREQ_16MHZ,
            PreambleLength::LEN_256,
            PreambleCode::CODE_3};

        inline constexpr static interrupt_configuration_t DEFAULT_INTERRUPT_CONFIG = {
            true,
            true,
            true,
            false,
            true};

        inline constexpr static frame_filtering_configuration_t FRAME_FILTER_CONFIG = {
            false,
            false,
            true,
            false,
            false,
            false,
            false,
            false};

        inline static volatile boolean sentAck = false;
        inline static volatile boolean receivedAck = false;

        Logger &logger;
        const MacAddress &mac;
        GTimer<millis> uwbReconnectTimer;
        UWBRadioState uwbState;

        UWBManager(Logger &logger, const MacAddress &mac);

        virtual device_configuration_t getDefaultConfig() const;
        virtual interrupt_configuration_t getDefaultInterruptConfig() const;
        virtual frame_filtering_configuration_t getDefaultFrameFilteringConfig() const;

        virtual void reset();
    };
}
