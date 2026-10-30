#include "common/include/uwb/UWBExchangeSession.h"

namespace common
{
    UWBExchangeSession::UWBExchangeSession(uint32_t sessionDurationMs)
        : sessionTimer(sessionDurationMs, false, GTMode::Timeout),
          sessionState(UWBExchangeSessionState::Idle),
          payloadReceivedFlag(false)
    {
    }

    bool UWBExchangeSession::start()
    {
        if (sessionState == UWBExchangeSessionState::Active)
        {
            return false;
        }

        sessionTimer.start();
        sessionState = UWBExchangeSessionState::Active;
        payloadReceivedFlag = false;
        return true;
    }

    void UWBExchangeSession::markPayloadReceived()
    {
        if (sessionState != UWBExchangeSessionState::Active)
        {
            return;
        }

        payloadReceivedFlag = true;
    }

    bool UWBExchangeSession::hasPayload() const 
    {
        return payloadReceivedFlag;
    }

    UWBExchangeSessionState UWBExchangeSession::tick()
    {
        if (sessionState != UWBExchangeSessionState::Active)
        {
            return sessionState;
        }

        if (sessionTimer.tick())
        {
            sessionState = UWBExchangeSessionState::TimedOut;
            return sessionState;
        }

        return sessionState;
    }

    UWBExchangeSessionState UWBExchangeSession::getState() const
    {
        return sessionState;
    }

    bool UWBExchangeSession::isActive() const
    {
        return sessionState == UWBExchangeSessionState::Active;
    }

    bool UWBExchangeSession::isIdle() const
    {
        return sessionState == UWBExchangeSessionState::Idle;
    }

    void UWBExchangeSession::complete()
    {
        if ((sessionState == UWBExchangeSessionState::Active || sessionState == UWBExchangeSessionState::TimedOut) && payloadReceivedFlag)
        {
            sessionTimer.stop();
            sessionState = UWBExchangeSessionState::Completed;
        }
    }

    void UWBExchangeSession::reset()
    {
        sessionTimer.stop();
        sessionState = UWBExchangeSessionState::Idle;
        payloadReceivedFlag = false;
    }
}
