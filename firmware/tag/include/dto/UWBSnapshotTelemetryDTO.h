#pragma once
#include <Arduino.h>
#include <vector>
#include "MacAddress.h"
#include "UWBScanSnapshotItemDTO.h"

struct UWBSnapshotTelemetryDTO
{
    MacAddress macAddress;
    unsigned long timestamp;
    std::vector<UWBScanSnapshotItemDTO> uwb;

    UWBSnapshotTelemetryDTO(const MacAddress &macAddress, unsigned long timestamp,
                            const std::vector<UWBScanSnapshotItemDTO> &uwb)
        : macAddress(macAddress), timestamp(timestamp), uwb(uwb) {}

    UWBSnapshotTelemetryDTO(const UWBSnapshotTelemetryDTO &other) = default;
    UWBSnapshotTelemetryDTO(UWBSnapshotTelemetryDTO &&other) = default;
};
