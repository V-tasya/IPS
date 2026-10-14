#pragma once

#ifdef DEBUG_MODE
    template <typename Callback>
    void Logger::log(LogLevel level, Callback message) const
    {
        Serial.print(levelToString(level));
        Serial.print(message());
        Serial.print("\n");
    }
#else
    template <typename Callback>
    void Logger::log(LogLevel level, Callback message) const {}
#endif