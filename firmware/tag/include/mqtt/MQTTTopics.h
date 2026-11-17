#pragma once

namespace tag::topics
{
    // SEND
    constexpr const char *BASE = "ips/v1/tag/";
    constexpr const char *SCAN_SNAPSHOT_TELEMETRY = "/telemetry/scan";
    constexpr const char *UWB_REALTIME_TELEMETRY = "/telemetry/uwb-realtime";
    constexpr const char *UWB_SNAPSHOT_TELEMETRY = "/telemetry/uwb";
    constexpr const char *UWB_SCAN_SNAPSHOT_TELEMETRY = "/telemetry/uwb-scan";

    // RECIEVE
    constexpr const char *SCAN_CONFIG = "/config/scan";
    constexpr const char *SCAN_CMD = "/cmd/scan";

}