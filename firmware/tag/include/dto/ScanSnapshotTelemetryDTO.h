#pragma once
#include <Arduino.h>
#include "MacAddress.h"
#include "WiFiNetworkDTO.h"
#include <vector>

struct ScanSnapshotTelemetryDTO
{
    MacAddress macAddress;
    uint64_t timestamp;
    std::vector<WiFiNetworkDTO> scans;

    ScanSnapshotTelemetryDTO(const MacAddress &macAddress, uint64_t timestamp, const std::vector<WiFiNetworkDTO> &scans)
        : macAddress(macAddress), timestamp(timestamp), scans(scans)
    {
    }

    ScanSnapshotTelemetryDTO(const ScanSnapshotTelemetryDTO &other) = default;
    ScanSnapshotTelemetryDTO(ScanSnapshotTelemetryDTO &&other) = default;
};