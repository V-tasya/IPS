#pragma once
#include "LedManager.h"

namespace common
{
    template <typename StateEnum>
    LedManager<StateEnum>::LedManager(Logger &logger, StateEnum offState)
        : logger(logger), brightness(255), isLedOn(false), activeState(offState)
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
            if (idx < states.size())
            {
                writeColor(states[idx].color);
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

        states[idx] = LedState(color, mode, intervalMs);
        return true;
    }

    template <typename StateEnum>
    bool LedManager<StateEnum>::setState(StateEnum state)
    {
        if (state == activeState)
        {
            return true;
        }

        const size_t nextIdx = static_cast<size_t>(state);
        if (nextIdx >= states.size() || !states[nextIdx].registered)
        {
            return false;
        }

        const size_t prevIdx = static_cast<size_t>(activeState);
        if (prevIdx < states.size())
        {
            states[prevIdx].disable();
        }

        activeState = state;
        states[nextIdx].enable();
        isLedOn = true;
        writeColor(states[nextIdx].color);

        return true;
    }

    template <typename StateEnum>
    StateEnum LedManager<StateEnum>::currentState() const
    {
        return activeState;
    }

    template <typename StateEnum>
    void LedManager<StateEnum>::tick()
    {
        const size_t currIdx = static_cast<size_t>(activeState);
        if (currIdx < states.size() && states[currIdx].tick())
        {
            isLedOn = !isLedOn;
            writeColor(isLedOn ? states[currIdx].color : LedColor::BLACK);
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