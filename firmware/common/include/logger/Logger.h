#pragma once
#include <Arduino.h>
#include <StringN.h>


#ifndef LOGGER_LEVEL
#define LOGGER_LEVEL LOG_INFO | LOG_WARN | LOG_DEBUG | LOG_ERROR
#endif

enum LogLevel : uint8_t
{
    LOG_INFO = 0x01,
    LOG_WARN = 0x02,
    LOG_DEBUG = 0x04,
    LOG_ERROR = 0x08,
    LOG_NONE= 0x00,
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
#include "Logger.tpp"
