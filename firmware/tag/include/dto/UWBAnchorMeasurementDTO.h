#pragma once
#include <Arduino.h>
#include "MacAddress.h"

struct UWBAnchorMeasurementDTO
{
    MacAddress macAddress;
    float distance = 0.0f;
    float rssi = 0.0f;
    float fpp = 0.0f;

    UWBAnchorMeasurementDTO() = default;
    UWBAnchorMeasurementDTO(const MacAddress &macAddress, float distance, float rssi, float fpp)
        : macAddress(macAddress), distance(distance), rssi(rssi), fpp(fpp) {}

    UWBAnchorMeasurementDTO(const UWBAnchorMeasurementDTO &other) = default;
};
