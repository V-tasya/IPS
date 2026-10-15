#pragma once
#include <Arduino.h>
#include <vector>
#include "WiFiNetworkDTO.h"

struct WiFiScanSnapshotItemDTO
{
    unsigned long deltaTime;
    std::vector<WiFiNetworkDTO> networks;

    WiFiScanSnapshotItemDTO() = default;
    WiFiScanSnapshotItemDTO(unsigned long deltaTime, const std::vector<WiFiNetworkDTO> &networks)
        : deltaTime(deltaTime), networks(networks) {}

    WiFiScanSnapshotItemDTO(const WiFiScanSnapshotItemDTO &other) = default;
    WiFiScanSnapshotItemDTO(WiFiScanSnapshotItemDTO &&other) = default;
};
