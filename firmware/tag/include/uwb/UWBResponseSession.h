#pragma once

#include <Arduino.h>
#include <GTimer.h>

namespace tag
{
    enum class UWBResponseSessionState : uint8_t
    {
        Idle,
        Active,
        Completed,
        TimedOut
    };

    class UWBResponseSession
    {
    public:
        explicit UWBResponseSession(uint32_t sessionDurationMs);

        bool start();
        void responseReceived();
        bool hasResponse() const;
        UWBResponseSessionState tick();
        UWBResponseSessionState getState() const;
        bool isActive() const;
        bool isIdle() const;
        void complete();
        void reset();

    private:
        GTimer<millis> sessionTimer;
        UWBResponseSessionState sessionState;
        bool responseReceivedFlag;
    };
}
