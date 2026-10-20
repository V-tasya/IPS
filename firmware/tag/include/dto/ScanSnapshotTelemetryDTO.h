#pragma once
#include <Arduino.h>
#include "MacAddress.h"
#include "WiFiNetworkDTO.h"
#include <vector>

struct ScanSnapshotTelemetryDTO
{
    MacAddress macAddress;
    unsigned long timestamp;
    std::vector<WiFiNetworkDTO> scans;

    ScanSnapshotTelemetryDTO(const MacAddress &macAddress, unsigned long timestamp, const std::vector<WiFiNetworkDTO> &scans)
        : macAddress(macAddress), timestamp(timestamp), scans(scans)
    {
    }

    ScanSnapshotTelemetryDTO(const ScanSnapshotTelemetryDTO &other) = default;
    ScanSnapshotTelemetryDTO(ScanSnapshotTelemetryDTO &&other) = default;
};