#pragma once
#include <Arduino.h>
#include "MacAddress.h"

struct ScanConfigItemDTO
{
    MacAddress macAddress;
    uint8_t channel;

    ScanConfigItemDTO() = default;
    ScanConfigItemDTO(const MacAddress &macAddress, uint8_t channel)
        : macAddress(macAddress), channel(channel) {}

    ScanConfigItemDTO(const ScanConfigItemDTO &other) = default;
    ScanConfigItemDTO &operator=(const ScanConfigItemDTO &other) = default;
};