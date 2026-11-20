#pragma once
#include <Arduino.h>
#include <GTL.h>
#include "StackUtils.h"

#ifndef TAG_NETWORK_WIFI_SCAN_MAX
#error "TAG_NETWORK_WIFI_SCAN_MAX must be defined in platformio.ini"
#endif

struct ScanConfigItemDTO
{
    MacAddress macAddress;
    uint8_t channel = 0;

    ScanConfigItemDTO() = default;
    ScanConfigItemDTO(const MacAddress &macAddress, uint8_t channel)
        : macAddress(macAddress), channel(channel) {}

    ScanConfigItemDTO(const ScanConfigItemDTO &other) = default;
    ScanConfigItemDTO &operator=(const ScanConfigItemDTO &other) = default;
};

struct ScanConfigDTO
{
    gtl::stack_static<ScanConfigItemDTO, TAG_NETWORK_WIFI_SCAN_MAX> configs;

    ScanConfigDTO() = default;
    ScanConfigDTO(const gtl::stack_static<ScanConfigItemDTO, TAG_NETWORK_WIFI_SCAN_MAX> &configs)
    {
        common::utils::copyStackStatic(this->configs, configs);
    }

    ScanConfigDTO(const ScanConfigDTO &other)
    {
        common::utils::copyStackStatic(configs, other.configs);
    }
    ScanConfigDTO &operator=(const ScanConfigDTO &other)
    {
        if (this != &other)
        {
            common::utils::copyStackStatic(configs, other.configs);
        }
        return *this;
    }
};