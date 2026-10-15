#pragma once
#include <Arduino.h>
#include "MacAddress.h"

struct UWBAnchorMeasurementDTO
{
    MacAddress macAddress;
    float distance;
    float rssi;
    float fpp;

    UWBAnchorMeasurementDTO(const MacAddress &macAddress, float distance, float rssi, float fpp)
        : macAddress(macAddress), distance(distance), rssi(rssi), fpp(fpp) {}

    UWBAnchorMeasurementDTO(const UWBAnchorMeasurementDTO &other) = default;
    UWBAnchorMeasurementDTO(UWBAnchorMeasurementDTO &&other) = default;
};


