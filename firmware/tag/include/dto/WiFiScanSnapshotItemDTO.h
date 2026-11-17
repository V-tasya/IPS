#pragma once
#include <Arduino.h>
#include <vector>
#include "WiFiNetworkDTO.h"

struct WiFiScanSnapshotItemDTO
{
    uint64_t deltaTime;
    std::vector<WiFiNetworkDTO> networks;

    WiFiScanSnapshotItemDTO() = default;
    WiFiScanSnapshotItemDTO(uint64_t deltaTime, const std::vector<WiFiNetworkDTO> &networks)
        : deltaTime(deltaTime), networks(networks) {}

    WiFiScanSnapshotItemDTO(const WiFiScanSnapshotItemDTO &other) = default;
    WiFiScanSnapshotItemDTO(WiFiScanSnapshotItemDTO &&other) = default;
};
