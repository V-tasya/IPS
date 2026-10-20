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

/* Function code */
constexpr byte DISCOVERY_TAG_REQ = 0x30;

// Activity codes
constexpr byte DISCOVERY_FINISHED = 0x03;

enum class UwbState : byte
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



namespace common
{
    class UWBManager
    {
    public:
        virtual void begin();
        virtual void tick();
        virtual ~UWBManager() = default;

    protected:
        Logger &logger;
        const MacAddress &mac;
        GTimer<millis> uwbReconnectTimer;

        static volatile boolean sentAck;
        static volatile boolean receivedAck;

        UwbState uwbState;


        constexpr static device_configuration_t DEFAULT_CONFIG = {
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

        constexpr static interrupt_configuration_t DEFAULT_INTERRUPT_CONFIG = {
            true,
            true,
            true,
            false,
            true};

        constexpr static frame_filtering_configuration_t FRAME_FILTER_CONFIG = {
            false,
            false,
            true,
            false, //? ASK
            false,
            false,
            false,
            false};

        UWBManager(Logger &logger, const MacAddress &mac);

        virtual device_configuration_t getDefaultConfig() const;
        virtual interrupt_configuration_t getDefaultInterruptConfig() const;
        virtual frame_filtering_configuration_t getDefaultFrameFilteringConfig() const;

        
        virtual void reset();
    };
}
