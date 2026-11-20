#pragma once
#include <Arduino.h>
#include <GTL.h>

#include "MacAddress.h"
#include "StackUtils.h"
#include "UWBAnchorMeasurementDTO.h"

#ifndef TAG_UWB_ANCHORS_MAX
#error "TAG_UWB_ANCHORS_MAX must be defined in platformio.ini"
#endif

#ifndef TAG_UWB_SNAPSHOT_ITEMS_MAX
#error "TAG_UWB_SNAPSHOT_ITEMS_MAX must be defined in platformio.ini"
#endif

struct UWBSnapshotItemDTO
{
    uint64_t deltaTime = 0;
    gtl::stack_static<UWBAnchorMeasurementDTO, TAG_UWB_ANCHORS_MAX> anchors;

    UWBSnapshotItemDTO() = default;
    UWBSnapshotItemDTO(uint64_t deltaTime, const gtl::stack_static<UWBAnchorMeasurementDTO, TAG_UWB_ANCHORS_MAX> &anchors)
        : deltaTime(deltaTime)
    {
        common::utils::copyStackStatic(this->anchors, anchors);
    }

    UWBSnapshotItemDTO(const UWBSnapshotItemDTO &other)
    {

        deltaTime = other.deltaTime;
        common::utils::copyStackStatic(anchors, other.anchors);
    }

    UWBSnapshotItemDTO &operator=(const UWBSnapshotItemDTO &other)
    {
        if (this != &other)
        {
            deltaTime = other.deltaTime;
            common::utils::copyStackStatic(anchors, other.anchors);
        }
        return *this;
    }
};

struct UWBSnapshotTelemetryDTO
{
    MacAddress macAddress;
    uint64_t timestamp = 0;
    gtl::stack_static<UWBSnapshotItemDTO, TAG_UWB_SNAPSHOT_ITEMS_MAX> uwb;

    UWBSnapshotTelemetryDTO() = default;
    UWBSnapshotTelemetryDTO(
        const MacAddress &macAddress, uint64_t timestamp,
        const gtl::stack_static<UWBSnapshotItemDTO, TAG_UWB_SNAPSHOT_ITEMS_MAX> &uwb)
        : macAddress(macAddress), timestamp(timestamp)
    {
        common::utils::copyStackStatic(this->uwb, uwb);
    }

    UWBSnapshotTelemetryDTO(const UWBSnapshotTelemetryDTO &other)
        : macAddress(other.macAddress), timestamp(other.timestamp)
    {
        common::utils::copyStackStatic(uwb, other.uwb);
    }

    UWBSnapshotTelemetryDTO &operator=(const UWBSnapshotTelemetryDTO &other)
    {
        if (this != &other)
        {
            macAddress = other.macAddress;
            timestamp = other.timestamp;

            common::utils::copyStackStatic(uwb, other.uwb);
        }
        return *this;
    }
};