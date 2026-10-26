#pragma once
#include <Arduino.h>
#include <array>
#include <vector>
#include "MacAddress.h"
#include "UWBScanSnapshotItemDTO.h"
#include "WiFiScanSnapshotItemDTO.h"

struct UWBScanSnapshotTelemetryDTO
{
    MacAddress macAddress;
    unsigned long timestamp;
    std::array<UWBScanSnapshotItemDTO, 10> uwb;
    std::array<WiFiScanSnapshotItemDTO, 3> scans;

    UWBScanSnapshotTelemetryDTO(const MacAddress &macAddress, unsigned long timestamp,
                                const std::array<UWBScanSnapshotItemDTO, 10> &uwb,
                                const std::array<WiFiScanSnapshotItemDTO, 3> &scans)
        : macAddress(macAddress), timestamp(timestamp), uwb(uwb), scans(scans) {}

    UWBScanSnapshotTelemetryDTO(const UWBScanSnapshotTelemetryDTO &other) = default;
    UWBScanSnapshotTelemetryDTO(UWBScanSnapshotTelemetryDTO &&other) = default;
};