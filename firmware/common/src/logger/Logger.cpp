#include "common/include/logger/Logger.h"

namespace common
{
  Logger &Logger::init()
  {
    static Logger instance;
    return instance;
  }

  Logger::Logger() {}

#ifdef DEBUG_MODE

  const __FlashStringHelper *Logger::levelToString(LogLevel level) const
  {
    switch (level)
    {
    case LOG_INFO:
      return F("[INFO] ");
    case LOG_WARN:
      return F("[WARN] ");
    case LOG_ERROR:
      return F("[ERROR] ");
    case LOG_DEBUG:
      return F("[DEBUG] ");
    default:
      return F("[UNKNOWN] ");
    }
  }

#endif
}
