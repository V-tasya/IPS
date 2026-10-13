#pragma once
#include <Arduino.h>
#include "MacAddress.h"

struct UwbMeasurement
{
    MacAddress tagMac;
    MacAddress anchorMac;
    float distance;

    UwbMeasurement(const char *tagMacStr, const char *anchorMacStr, float distance)
        : tagMac(tagMacStr), anchorMac(anchorMacStr), distance(distance) {}

    UwbMeasurement(const UwbMeasurement &other) = default;
    UwbMeasurement(UwbMeasurement &&other) = default;
};