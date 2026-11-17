#pragma once
#include <Arduino.h>
#include <vector>
#include "MacAddress.h"
#include "UWBScanSnapshotItemDTO.h"

struct UWBSnapshotTelemetryDTO
{
    MacAddress macAddress;
    uint64_t timestamp;
    std::vector<UWBScanSnapshotItemDTO> uwb;

    UWBSnapshotTelemetryDTO(const MacAddress &macAddress, uint64_t timestamp,
                            const std::vector<UWBScanSnapshotItemDTO> &uwb)
        : macAddress(macAddress), timestamp(timestamp), uwb(uwb) {}

    UWBSnapshotTelemetryDTO(const UWBSnapshotTelemetryDTO &other) = default;
    UWBSnapshotTelemetryDTO(UWBSnapshotTelemetryDTO &&other) = default;
};
