#include "common/include/led/LedManager.h"

namespace common
{
    LedManager &LedManager::init(Logger &logger)
    {
        static LedManager instance(logger);
        return instance;
    }

    LedManager::LedManager(Logger &logger)
        : logger(logger), brightness(255), isLedOn(false), stateId(UINT8_MAX), nextStateId(0), states{}
    {
    }

    void LedManager::begin()
    {
        logger.log(LOG_INFO, []()
                   { return F("(LedManager::begin) Initializing..."); });

        registerState(LedStateId::OFF, LedColor::BLACK, LedMode::SOLID);
        registerState(LedStateId::IDLE, LedColor::WHITE, LedMode::SOLID);

        setState(LedStateId::OFF);

        logger.log(LOG_INFO, []()
                   { return F("(LedManager::begin) Initialized."); });
    }

    void LedManager::tick()
    {
        if (states[stateId].tick())
        {
            writeColor(isLedOn ? LedColor::BLACK : states[stateId].color);
        }
    }

    void LedManager::setBrightness(uint8_t brightness)
    {
        if (this->brightness == brightness)
            return;
        this->brightness = brightness;
        writeColor(states[stateId].color);
    }

    bool LedManager::registerState(uint8_t &stateId, const Color &stateColor, LedMode stateMode, uint32_t intervalMs)
    {
        uint8_t nextId = nextStateId;

        if (nextId >= states.size())
        {
            stateId = UINT8_MAX;
            logger.log(LOG_ERROR, []()
                       { return F("(LedManager::registerState) Failed to register: max states reached"); });
            return false;
        }

        stateId = nextId;
        ++nextStateId;
        states[stateId] = LedState(stateColor, stateMode, intervalMs);

        logger.log(LOG_DEBUG, [stateId]()
                   { String128 buf(F("(LedManager::registerState) Registered state with ID: ")); buf.add(stateId); return buf; });

        return true;
    }

    bool LedManager::setState(uint8_t stateId)
    {
        if (stateId == UINT8_MAX || stateId >= states.size())
        {
            logger.log(LOG_ERROR, [stateId]()
                       { String128 buf(F("(LedManager::setState) Failed to set state: invalid state ID: ")); buf.add(stateId); return buf; });
            return false;
        }

        if (stateId == this->stateId)
        {
            return true;
        }

        states[this->stateId].disable();
        this->stateId = stateId;
        states[stateId].enable();

        writeColor(states[stateId].color);
        return true;
    }

    void LedManager::writeColor(const Color &color)
    {
        isLedOn = (color != LedColor::BLACK);
        Color scaled = applyBrightness(color, brightness);
        neopixelWrite(LED_PIN, scaled.red, scaled.green, scaled.blue);
    }

    constexpr Color LedManager::applyBrightness(const Color &color, uint8_t brightness)
    {
        return Color{
            static_cast<uint8_t>((static_cast<uint16_t>(color.red) * brightness + 127) / 255),
            static_cast<uint8_t>((static_cast<uint16_t>(color.green) * brightness + 127) / 255),
            static_cast<uint8_t>((static_cast<uint16_t>(color.blue) * brightness + 127) / 255)};
    }
}
