#pragma once
#include "LedManager.h"

namespace common
{
    template <typename StateEnum>
    LedManager<StateEnum>::LedManager(Logger &logger, StateEnum offState)
        : logger(logger),
          brightness(255),
          isLedOn(false),
          activeState(offState),
          activeStage(LedStep::IDLE),
          blinkTimer(0, false, GTMode::Interval),
          holdTimer(0, false, GTMode::Overflow)
    {
    }

    template <typename StateEnum>
    void LedManager<StateEnum>::begin()
    {
        pinMode(LED_PIN, OUTPUT);
        writeColor(LedColor::BLACK);
    }

    template <typename StateEnum>
    void LedManager<StateEnum>::setBrightness(uint8_t newBrightness)
    {
        brightness = newBrightness;
        if (isLedOn)
        {
            const size_t idx = static_cast<size_t>(activeState);
            if (idx < states.size() && states[idx].registered)
            {
                writeColor(getProfileForStage(states[idx], activeStage).color);
            }
        }
    }

    template <typename StateEnum>
    bool LedManager<StateEnum>::registerState(StateEnum state, const Color &color, LedMode mode, uint32_t intervalMs)
    {
        const size_t idx = static_cast<size_t>(state);
        if (idx >= states.size())
        {
            return false;
        }

        LedState st;
        st.registered = true;
        st.isWorkflow = false;
        st.processing = {color, mode, intervalMs};

        states[idx] = st;
        return true;
    }

    template <typename StateEnum>
    bool LedManager<StateEnum>::registerState(StateEnum state,
                                                      const LedProfile &processing,
                                                      const LedProfile &complete,
                                                      const LedProfile &failed,
                                                      uint32_t resultHoldMs)
    {
        const size_t idx = static_cast<size_t>(state);
        if (idx >= states.size())
        {
            return false;
        }

        LedState st;
        st.registered = true;
        st.isWorkflow = true;
        st.processing = processing;
        st.complete = complete;
        st.failed = failed;
        st.resultHoldMs = resultHoldMs;

        states[idx] = st;
        return true;
    }

    template <typename StateEnum>
    bool LedManager<StateEnum>::setState(StateEnum state)
    {
        const size_t nextIdx = static_cast<size_t>(state);
        if (nextIdx >= states.size() || !states[nextIdx].registered)
        {
            return false;
        }

        if (state == activeState && !states[nextIdx].isWorkflow)
        {
            return true;
        }

        LedStep initialStage = states[nextIdx].isWorkflow ? LedStep::PROCESSING : LedStep::IDLE;
        applyStage(state, initialStage);
        return true;
    }

    template <typename StateEnum>
    bool LedManager<StateEnum>::complete()
    {
        if (activeStage != LedStep::PROCESSING)
        {
            return false;
        }
        applyStage(activeState, LedStep::COMPLETE);
        return true;
    }

    template <typename StateEnum>
    bool LedManager<StateEnum>::failed()
    {
        if (activeStage != LedStep::PROCESSING)
        {
            return false;
        }
        applyStage(activeState, LedStep::FAILED);
        return true;
    }

    template <typename StateEnum>
    bool LedManager<StateEnum>::isShowingResult() const
    {
        return holdTimer.running() && !holdTimer.tick();
    }

    template <typename StateEnum>
    void LedManager<StateEnum>::applyStage(StateEnum state, LedStep stage)
    {

        activeState = state;
        activeStage = stage;

        const LedState &st = states[static_cast<size_t>(state)];
        const LedProfile &profile = getProfileForStage(st, stage);

        blinkTimer.stop();
        holdTimer.stop();

        if (profile.mode == LedMode::BLINK && profile.intervalMs > 0)
        {
            blinkTimer.setTime(profile.intervalMs);
            blinkTimer.start();
        }

        if ((stage == LedStep::COMPLETE || stage == LedStep::FAILED) && st.resultHoldMs > 0)
        {
            holdTimer.setTime(st.resultHoldMs);
            holdTimer.start();
        }

        isLedOn = true;
        writeColor(profile.color);
    }

    template <typename StateEnum>
    const LedProfile &LedManager<StateEnum>::getProfileForStage(const LedState &st, LedStep stage) const
    {
        switch (stage)
        {
        case LedStep::COMPLETE:
            return st.complete;
        case LedStep::FAILED:
            return st.failed;
        case LedStep::PROCESSING:
        case LedStep::IDLE:
        default:
            return st.processing;
        }
    }

    template <typename StateEnum>
    StateEnum LedManager<StateEnum>::currentState() const
    {
        return activeState;
    }

    template <typename StateEnum>
    LedStep LedManager<StateEnum>::currentStage() const
    {
        return activeStage;
    }

    template <typename StateEnum>
    void LedManager<StateEnum>::tick()
    {
        if (blinkTimer.tick())
        {
            const size_t currIdx = static_cast<size_t>(activeState);
            if (currIdx < states.size())
            {
                const LedProfile &profile = getProfileForStage(states[currIdx], activeStage);
                isLedOn = !isLedOn;
                writeColor(isLedOn ? profile.color : LedColor::BLACK);
            }
        }
    }

    template <typename StateEnum>
    void LedManager<StateEnum>::writeColor(const Color &color)
    {
        const Color scaled = applyBrightness(color, brightness);
        neopixelWrite(LED_PIN, scaled.red, scaled.green, scaled.blue);
    }

    template <typename StateEnum>
    constexpr Color LedManager<StateEnum>::applyBrightness(const Color &color, uint8_t brightness)
    {
        return {
            static_cast<uint8_t>((static_cast<uint16_t>(color.red) * brightness) / 255),
            static_cast<uint8_t>((static_cast<uint16_t>(color.green) * brightness) / 255),
            static_cast<uint8_t>((static_cast<uint16_t>(color.blue) * brightness) / 255)};
    }
}