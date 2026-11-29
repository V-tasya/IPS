#include "common/include/time/TimeManager.h"

namespace common
{
    TimeManager &TimeManager::init(Logger &logger,
                                   long gmtOffsetSec,
                                   int daylightOffsetSec,
                                   const char *ntpServer1,
                                   const char *ntpServer2,
                                   const char *ntpServer3)
    {
        static TimeManager instance(logger,
                                    gmtOffsetSec,
                                    daylightOffsetSec,
                                    ntpServer1,
                                    ntpServer2,
                                    ntpServer3);
        return instance;
    }

    TimeManager::TimeManager(Logger &logger,
                             long gmtOffsetSec,
                             int daylightOffsetSec,
                             const char *ntpServer1,
                             const char *ntpServer2,
                             const char *ntpServer3)
        : logger(logger),
          gmtOffsetSec(gmtOffsetSec),
          daylightOffsetSec(daylightOffsetSec),
          ntpServer1(ntpServer1),
          ntpServer2(ntpServer2),
          ntpServer3(ntpServer3)
    {
    }

    void TimeManager::begin()
    {
        sntp_set_time_sync_notification_cb([](struct timeval *tv)
                                           { (void)tv; });

        configTime(gmtOffsetSec, daylightOffsetSec, ntpServer1, ntpServer2, ntpServer3);

        logger.log(LOG_INFO, []()
                   { return F("(TimeManager::begin) SNTP time sync initialized."); });
    }

    bool TimeManager::isSynced() const
    {
        time_t now = 0;
        time(&now);
        return now > MIN_VALID_UNIX_TIMESTAMP;
    }

    uint64_t TimeManager::getUnixSeconds() const
    {
        time_t now = 0;
        time(&now);
        return static_cast<uint64_t>(now);
    }

    uint64_t TimeManager::getUnixMillis() const
    {
        struct timeval tv{};
        gettimeofday(&tv, nullptr);
        return static_cast<uint64_t>(tv.tv_sec) * 1000ULL +
               (static_cast<uint64_t>(tv.tv_usec) / 1000ULL);
    }
}