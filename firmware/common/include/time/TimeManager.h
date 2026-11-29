#pragma once

#include <Arduino.h>
#include <time.h>
#include <esp_sntp.h>
#include <sys/time.h>
#include "common/include/logger/Logger.h"

namespace common
{
    class TimeManager
    {
    public:
        static TimeManager &init(Logger &logger,
                                 long gmtOffsetSec = 0,
                                 int daylightOffsetSec = 0,
                                 const char *ntpServer1 = "pool.ntp.org",
                                 const char *ntpServer2 = "time.google.com",
                                 const char *ntpServer3 = "time.cloudflare.com");

        TimeManager(const TimeManager &) = delete;
        TimeManager &operator=(const TimeManager &) = delete;

        void begin();

        bool isSynced() const;
        uint64_t getUnixSeconds() const;
        uint64_t getUnixMillis() const;

    private:
        TimeManager(Logger &logger,
                    long gmtOffsetSec,
                    int daylightOffsetSec,
                    const char *ntpServer1,
                    const char *ntpServer2,
                    const char *ntpServer3);

        static constexpr time_t MIN_VALID_UNIX_TIMESTAMP = 1700000000;

        Logger &logger;
        long gmtOffsetSec;
        int daylightOffsetSec;
        const char *ntpServer1;
        const char *ntpServer2;
        const char *ntpServer3;
    };
}