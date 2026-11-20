#pragma once
#include <Arduino.h>
#include "MacAddress.h"

struct ScanConfigDTO
{
    MacAddress macAddress;
    uint8_t channel;

    ScanConfigDTO(const MacAddress &macAddress, uint8_t channel)
        : macAddress(macAddress), channel(channel) {}

    ScanConfigDTO(const ScanConfigDTO &other) = default;
    ScanConfigDTO(ScanConfigDTO &&other) = default;
};
