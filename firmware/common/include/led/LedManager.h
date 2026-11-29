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

enum class LedStep : uint8_t
{
    IDLE = 0,       // Обычное статичное состояние (OFF, READY и т.д.)
    PROCESSING = 1, // Идет выполнение задачи
    COMPLETE = 2,   // Успешное завершение
    FAILED = 3      // Ошибка выполнения
};

struct LedProfile
{
    Color color{LedColor::BLACK};
    LedMode mode{LedMode::SOLID};
    uint32_t intervalMs = 0;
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
        bool registerState(StateEnum state, const Color &color, LedMode mode, uint32_t intervalMs = 0);
        bool registerState(StateEnum state, const LedProfile &processing, const LedProfile &complete, const LedProfile &failed, uint32_t resultHoldMs = 1500);

        bool setState(StateEnum state);

        bool complete();
        bool failed();
        bool isShowingResult() const;

        StateEnum currentState() const;
        LedStep currentStage() const;

    private:
        struct LedState
        {
            bool registered = false;
            bool isWorkflow = false;
            uint32_t resultHoldMs = 0;

            LedProfile processing{};
            LedProfile complete{};
            LedProfile failed{};
        };

        Logger &logger;
        uint8_t brightness;
        bool isLedOn;

        StateEnum activeState;
        LedStep activeStage;

        GTimer<millis> blinkTimer;
        mutable GTimer<millis> holdTimer;

        std::array<LedState, static_cast<size_t>(StateEnum::Count)> states;

        void applyStage(StateEnum state, LedStep stage);
        const LedProfile &getProfileForStage(const LedState &st, LedStep stage) const;

        static constexpr Color applyBrightness(const Color &color, uint8_t brightness);
        void writeColor(const Color &color);
    };
}

#include "LedManager.tpp"