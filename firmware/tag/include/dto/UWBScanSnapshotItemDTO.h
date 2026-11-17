#pragma once
#include <Arduino.h>
#include <vector>
#include "UWBAnchorMeasurementDTO.h"

struct UWBScanSnapshotItemDTO
{
    uint64_t deltaTime;
    std::vector<UWBAnchorMeasurementDTO> anchors;

    UWBScanSnapshotItemDTO() = default;
    UWBScanSnapshotItemDTO(uint64_t deltaTime, const std::vector<UWBAnchorMeasurementDTO> &anchors)
        : deltaTime(deltaTime), anchors(anchors) {}

    UWBScanSnapshotItemDTO(const UWBScanSnapshotItemDTO &other) = default;
    UWBScanSnapshotItemDTO(UWBScanSnapshotItemDTO &&other) = default;
};
