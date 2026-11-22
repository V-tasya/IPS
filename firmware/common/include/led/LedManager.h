#pragma once
#include <Arduino.h>
#include <GTimer.h>
#include <array>
#include "common/include/logger/Logger.h"

#ifndef LED_PIN
#error "LED_PIN must be defined in platformio.ini"
#endif

struct Color
{
    uint8_t red = 0;
    uint8_t green = 0;
    uint8_t blue = 0;

    constexpr bool operator==(const Color &other) const
    {
        return red == other.red && green == other.green && blue == other.blue;
    }

    constexpr bool operator!=(const Color &other) const
    {
        return !(*this == other);
    }
};

namespace LedColor
{
    constexpr Color BLACK{0, 0, 0};
    constexpr Color RED{255, 0, 0};
    constexpr Color GREEN{0, 255, 0};
    constexpr Color BLUE{0, 0, 255};
    constexpr Color YELLOW{255, 255, 0};
    constexpr Color CYAN{0, 255, 255};
    constexpr Color MAGENTA{255, 0, 255};
    constexpr Color WHITE{255, 255, 255};
    constexpr Color ORANGE{255, 85, 0};
}

enum class LedMode : uint8_t
{
    SOLID = 0,
    BLINK = 1
};

namespace common
{

    template <typename StateEnum>
    class LedManager
    {
    public:
        explicit LedManager(Logger &logger, StateEnum offState);

        void begin();
        void tick();

        void setBrightness(uint8_t brightness);
        bool registerState(StateEnum state, const Color &color, LedMode mode = LedMode::SOLID, uint32_t intervalMs = 0);
        bool setState(StateEnum state);
        StateEnum currentState() const;

    private:
        struct LedState
        {
            Color color{LedColor::BLACK};
            LedMode mode{LedMode::SOLID};
            GTimer<millis> timer{0, false, GTMode::Interval};
            bool registered = false;

            LedState() = default;
            LedState(const Color &color, LedMode mode, uint32_t intervalMs)
                : color(color), mode(mode), timer(intervalMs, false, GTMode::Interval, true), registered(true) {}

            // clang-format off
            void enable() { if (LedMode::BLINK == mode) timer.start(); }
            void disable() { if (LedMode::BLINK == mode) timer.stop(); }
            bool tick() { return (LedMode::BLINK == mode) && timer.tick(); }
            // clang-format on
        };

        void writeColor(const Color &color);
        static constexpr Color applyBrightness(const Color &color, uint8_t brightness);

        Logger &logger;
        uint8_t brightness;
        bool isLedOn;
        StateEnum activeState;
        std::array<LedState, static_cast<size_t>(StateEnum::Count)> states{};
    };
}

#include "LedManager.tpp"