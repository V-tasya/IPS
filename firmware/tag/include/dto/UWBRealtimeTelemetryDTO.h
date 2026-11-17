#pragma once
#include <Arduino.h>
#include <vector>
#include "MacAddress.h"
#include "UWBAnchorMeasurementDTO.h"

struct UWBRealtimeTelemetryDTO
{
    MacAddress macAddress;
    uint64_t timestamp;
    std::vector<UWBAnchorMeasurementDTO> anchors;

    UWBRealtimeTelemetryDTO(const MacAddress &macAddress, uint64_t timestamp,
                            const std::vector<UWBAnchorMeasurementDTO> &anchors)
        : macAddress(macAddress), timestamp(timestamp), anchors(anchors) {}

    UWBRealtimeTelemetryDTO(const UWBRealtimeTelemetryDTO &other) = default;
    UWBRealtimeTelemetryDTO(UWBRealtimeTelemetryDTO &&other) = default;
};
