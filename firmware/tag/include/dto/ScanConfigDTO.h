#pragma once
#include <Arduino.h>
#include <GTL.h>

#include "ScanConfigItemDTO.h"
#include "StackUtils.h"

#ifndef TAG_NETWORK_WIFI_SCAN_MAX
#error "TAG_NETWORK_WIFI_SCAN_MAX must be defined in platformio.ini"
#endif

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