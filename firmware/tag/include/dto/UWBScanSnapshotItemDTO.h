#pragma once
#include <Arduino.h>
#include <vector>
#include "UWBAnchorMeasurementDTO.h"

struct UWBScanSnapshotItemDTO
{
    unsigned long deltaTime;
    std::vector<UWBAnchorMeasurementDTO> anchors;

    UWBScanSnapshotItemDTO() = default;
    UWBScanSnapshotItemDTO(unsigned long deltaTime, const std::vector<UWBAnchorMeasurementDTO> &anchors)
        : deltaTime(deltaTime), anchors(anchors) {}

    UWBScanSnapshotItemDTO(const UWBScanSnapshotItemDTO &other) = default;
    UWBScanSnapshotItemDTO(UWBScanSnapshotItemDTO &&other) = default;
};
