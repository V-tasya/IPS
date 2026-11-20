#pragma once
#include <Arduino.h>
#include <GTL.h>

#include "MacAddress.h"
#include "StackUtils.h"
#include "UWBAnchorMeasurementDTO.h"

#ifndef TAG_UWB_ANCHORS_MAX
#error "TAG_UWB_ANCHORS_MAX must be defined in platformio.ini"
#endif

struct UWBRealtimeTelemetryDTO
{
    MacAddress macAddress;
    uint64_t timestamp = 0;
    gtl::stack_static<UWBAnchorMeasurementDTO, TAG_UWB_ANCHORS_MAX> anchors;

    UWBRealtimeTelemetryDTO() = default;
    UWBRealtimeTelemetryDTO(
        const MacAddress &macAddress, uint64_t timestamp,
        const gtl::stack_static<UWBAnchorMeasurementDTO, TAG_UWB_ANCHORS_MAX> &anchors)
        : macAddress(macAddress), timestamp(timestamp)
    {
        common::utils::copyStackStatic(this->anchors, anchors);
    }

    UWBRealtimeTelemetryDTO(const UWBRealtimeTelemetryDTO &other)
        : macAddress(other.macAddress), timestamp(other.timestamp)
    {
        common::utils::copyStackStatic(anchors, other.anchors);
    }

    UWBRealtimeTelemetryDTO &operator=(const UWBRealtimeTelemetryDTO &other)
    {
        if (this != &other)
        {
            macAddress = other.macAddress;
            timestamp = other.timestamp;

            common::utils::copyStackStatic(anchors, other.anchors);
        }
        return *this;
    }
};