#include "uwb/UWBResponseSession.h"

namespace tag
{
    UWBResponseSession::UWBResponseSession(uint32_t sessionDurationMs)
        : sessionTimer(sessionDurationMs, false, GTMode::Timeout),
          sessionState(UWBResponseSessionState::Idle),
          responseReceivedFlag(false)
    {
    }

    bool UWBResponseSession::start()
    {
        if (sessionState == UWBResponseSessionState::Active)
        {
            return false;
        }

        sessionTimer.start();
        sessionState = UWBResponseSessionState::Active;
        responseReceivedFlag = false;
        return true;
    }

    void UWBResponseSession::responseReceived()
    {
        if (sessionState != UWBResponseSessionState::Active)
        {
            return;
        }

        responseReceivedFlag = true;
    }

    bool UWBResponseSession::hasResponse() const
    {
        return responseReceivedFlag;
    }

    UWBResponseSessionState UWBResponseSession::tick()
    {
        if (sessionState != UWBResponseSessionState::Active)
        {
            return sessionState;
        }

        if (sessionTimer.tick())
        {
            sessionState = UWBResponseSessionState::TimedOut;
            return sessionState;
        }

        return sessionState;
    }

    UWBResponseSessionState UWBResponseSession::getState() const
    {
        return sessionState;
    }

    bool UWBResponseSession::isActive() const
    {
        return sessionState == UWBResponseSessionState::Active;
    }

    bool UWBResponseSession::isIdle() const
    {
        return sessionState == UWBResponseSessionState::Idle;
    }

    void UWBResponseSession::complete()
    {
        if ((sessionState == UWBResponseSessionState::Active || sessionState == UWBResponseSessionState::TimedOut) && responseReceivedFlag)
        {
            sessionTimer.stop();
            sessionState = UWBResponseSessionState::Completed;
        }
    }

    void UWBResponseSession::reset()
    {
        sessionTimer.stop();
        sessionState = UWBResponseSessionState::Idle;
        responseReceivedFlag = false;
    }
}
