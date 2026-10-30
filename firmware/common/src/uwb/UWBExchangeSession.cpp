#include "common/include/uwb/UWBExchangeSession.h"

namespace common
{
    UWBExchangeSession::UWBExchangeSession(uint32_t sessionDurationMs)
        : sessionTimer(sessionDurationMs, false, GTMode::Timeout),
          sessionState(UWBExchangeSessionState::Idle),
          responseReceivedFlag(false)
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
        responseReceivedFlag = false;
        return true;
    }

    void UWBExchangeSession::responseReceived() //TODO переименовать
    {
        if (sessionState != UWBExchangeSessionState::Active)
        {
            return;
        }

        responseReceivedFlag = true;
    }

    bool UWBExchangeSession::hasResponse() const //TODO переименовать 
    {
        return responseReceivedFlag;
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
        if ((sessionState == UWBExchangeSessionState::Active || sessionState == UWBExchangeSessionState::TimedOut) && responseReceivedFlag)
        {
            sessionTimer.stop();
            sessionState = UWBExchangeSessionState::Completed;
        }
    }

    void UWBExchangeSession::reset()
    {
        sessionTimer.stop();
        sessionState = UWBExchangeSessionState::Idle;
        responseReceivedFlag = false;
    }
}
