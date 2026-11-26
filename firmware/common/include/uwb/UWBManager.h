#pragma once
#include <Arduino.h>
#include <GTimer.h>
#include <SPI.h>
#include <DW1000Ng.hpp>
#include <DW1000NgUtils.hpp>
#include <DW1000NgTime.hpp>
#include <DW1000NgConstants.hpp>
#include <DW1000NgRTLS.hpp>
#include <DW1000NgRanging.hpp>
#include "common/include/logger/Logger.h"
#include "common/include/types/MacAddress.h"
#include "common/include/uwb/UWBExchangeSession.h"

#ifndef UWB_RST_PIN
#error "UWB_RST_PIN must be defined in platformio.ini"
#endif

#ifndef UWB_IRQ_PIN
#error "UWB_IRQ_PIN must be defined in platformio.ini"
#endif

#ifndef UWB_SS_PIN
#error "UWB_SS_PIN must be defined in platformio.ini"
#endif

#ifndef UWB_NET_ID
#error "UWB_NET_ID must be defined in platformio.ini"
#endif

#ifndef UWB_ANTENNA_DELAY
#error "UWB_ANTENNA_DELAY must be defined in platformio.ini"
#endif

#ifndef UWB_WATCHDOG_TIMEOUT_MS
#error "UWB_WATCHDOG_TIMEOUT_MS must be defined in platformio.ini"
#endif

#ifndef UWB_RANGING_REPLY_DELAY_US
#error "UWB_RANGING_REPLY_DELAY_US must be defined in platformio.ini"
#endif

#ifndef UWB_SCAN_REPLY_BASE_DELAY_US
#error "UWB_SCAN_REPLY_BASE_DELAY_US must be defined in platformio.ini"
#endif

#ifndef UWB_SCAN_REPLY_STEP_US
#error "UWB_SCAN_REPLY_STEP_US must be defined in platformio.ini"
#endif

#ifndef UWB_SCAN_SESSION_TIMEOUT_MS
#error "UWB_SCAN_SESSION_TIMEOUT_MS must be defined in platformio.ini"
#endif

#ifndef UWB_RANGING_SESSION_TIMEOUT_MS
#error "UWB_RANGING_SESSION_TIMEOUT_MS must be defined in platformio.ini"
#endif

namespace common
{
    class UWBManager
    {
    public:
        virtual ~UWBManager() = default;

    protected:
        /* Function code */
        inline constexpr static byte DISCOVERY_TAG_REQ = 0x30;
        // Activity codes
        inline constexpr static byte DISCOVERY_FINISHED = 0x03;

        // inline constexpr static device_configuration_t DEFAULT_CONFIG = { // Speed mode
        //     false,
        //     true,
        //     false,
        //     true,
        //     true,
        //     SFDMode::STANDARD_SFD,
        //     Channel::CHANNEL_5,
        //     DataRate::RATE_6800KBPS,
        //     PulseFrequency::FREQ_64MHZ,
        //     PreambleLength::LEN_128,
        //     PreambleCode::CODE_3};

        inline constexpr static device_configuration_t DEFAULT_CONFIG = {
            false,
            true,
            false,
            true,
            true,
            SFDMode::STANDARD_SFD,
            Channel::CHANNEL_5,
            DataRate::RATE_110KBPS,
            PulseFrequency::FREQ_64MHZ,
            PreambleLength::LEN_1024,
            PreambleCode::CODE_3};

        inline constexpr static interrupt_configuration_t DEFAULT_INTERRUPT_CONFIG = {
            true,
            true,
            true,
            false,
            true,
            false};

        inline constexpr static frame_filtering_configuration_t FRAME_FILTER_CONFIG = {
            false,
            false,
            true,
            true,
            false,
            false,
            false,
            false};

        inline static boolean sentAck = false;
        inline static boolean receivedAck = false;
        
        inline static volatile boolean interruptFlag = false;

        using UWBExchangeSession = common::UWBExchangeSession;
        using UWBExchangeSessionState = common::UWBExchangeSessionState;

        Logger &logger;
        const MacAddress &mac;
        GTimer<millis> watchdogTimer;

        UWBManager(Logger &logger, const MacAddress &mac);

        device_configuration_t getDefaultConfig() const;
        virtual interrupt_configuration_t getDefaultInterruptConfig() const;
        virtual frame_filtering_configuration_t getDefaultFrameFilteringConfig() const;

        virtual void begin();
        virtual void tick();
        virtual void reset();
        virtual bool isRadioBusy() const = 0;
        virtual bool isBusy() const = 0;
    };
}
