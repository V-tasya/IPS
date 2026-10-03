#pragma once
#include <Arduino.h>
#include <StringN.h>

namespace common
{

    enum LogLevel
    {
        LOG_INFO,
        LOG_WARN,
        LOG_ERROR,
        LOG_DEBUG,
    };

    class Logger
    {
    public:
        static Logger &init();

        template <typename Callback>
        void log(LogLevel level, Callback message) const;

    private:
        Logger();
        const __FlashStringHelper *levelToString(LogLevel level) const;
    };
}
#include "Logger.tpp"
