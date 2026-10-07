#pragma once

#ifdef DEBUG_MODE
namespace common
{
    template <typename Callback>
    void Logger::log(LogLevel level, Callback message) const
    {
        Serial.print(levelToString(level));
        Serial.print(message());
        Serial.print("\n");
    }
}
#else
namespace common
{
    template <typename Callback>
    void Logger::log(LogLevel level, Callback message) const {}
}
#endif