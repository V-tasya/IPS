#pragma once

template <typename Callback>
void Logger::log(LogLevel level, Callback message) const
{
    if (!(level & (LOGGER_LEVEL)))
    {
        return;
    }

    Serial.print(levelToString(level));
    Serial.print(message());
    Serial.print("\n");
}
