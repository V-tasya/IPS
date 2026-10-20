#pragma once
#include <Arduino.h>
#include <vector>
#include "MacAddress.h"
#include "UWBAnchorMeasurementDTO.h"

struct UWBRealtimeTelemetryDTO
{
    MacAddress macAddress;
    unsigned long timestamp;
    std::vector<UWBAnchorMeasurementDTO> anchors;

    UWBRealtimeTelemetryDTO(const MacAddress &macAddress, unsigned long timestamp,
                            const std::vector<UWBAnchorMeasurementDTO> &anchors)
        : macAddress(macAddress), timestamp(timestamp), anchors(anchors) {}

    UWBRealtimeTelemetryDTO(const UWBRealtimeTelemetryDTO &other) = default;
    UWBRealtimeTelemetryDTO(UWBRealtimeTelemetryDTO &&other) = default;
};
