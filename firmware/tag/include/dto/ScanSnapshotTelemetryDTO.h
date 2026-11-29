#pragma once
#include <Arduino.h>
#include <GTL.h>

#include "MacAddress.h"
#include "StackUtils.h"
#include "WiFiNetworkDTO.h"

#ifndef TAG_NETWORK_WIFI_SCAN_MAX
#error "TAG_NETWORK_WIFI_SCAN_MAX must be defined in platformio.ini"
#endif

struct ScanSnapshotTelemetryDTO
{
    MacAddress macAddress;
    uint64_t timestamp = 0;
    gtl::stack_static<WiFiNetworkDTO, TAG_NETWORK_WIFI_SCAN_MAX> scans;

    ScanSnapshotTelemetryDTO() = default;
    ScanSnapshotTelemetryDTO(
        const MacAddress &macAddress, uint64_t timestamp,
        const gtl::stack_static<WiFiNetworkDTO, TAG_NETWORK_WIFI_SCAN_MAX> &scans)
        : macAddress(macAddress), timestamp(timestamp)
    {
        common::utils::copyStackStatic(this->scans, scans);
    }

    ScanSnapshotTelemetryDTO(const ScanSnapshotTelemetryDTO &other)
        : macAddress(other.macAddress), timestamp(other.timestamp)
    {
        common::utils::copyStackStatic(scans, other.scans);
    }

    ScanSnapshotTelemetryDTO &operator=(const ScanSnapshotTelemetryDTO &other)
    {
        if (this != &other)
        {
            macAddress = other.macAddress;
            timestamp = other.timestamp;

            common::utils::copyStackStatic(scans, other.scans);
        }
        return *this;
    }
};