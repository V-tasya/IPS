#pragma once
#include <Arduino.h>
#include <GTimer.h>

namespace common 
{
    enum class UWBExchangeSessionState : uint8_t
    {
        Idle,
        Active,
        Completed,
        TimedOut
    };

    class UWBExchangeSession
    {
    public:
        explicit UWBExchangeSession(uint32_t sessionDurationMs);

        bool start();
        void markPayloadReceived();
        bool hasPayload() const;
        UWBExchangeSessionState tick();
        UWBExchangeSessionState getState() const;
        bool isActive() const;
        bool isIdle() const;
        void complete();
        void reset();

    private:
        GTimer<millis> sessionTimer;
        UWBExchangeSessionState sessionState;
        bool payloadReceivedFlag;
    };
}
