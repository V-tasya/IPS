#pragma once
#include <Arduino.h>
#include <GTL.h>
#include "MacAddress.h"
#include "StackUtils.h"
#include "UWBAnchorMeasurementDTO.h"
#include "WiFiNetworkDTO.h"

#ifndef TAG_UWB_ANCHORS_MAX
#error "TAG_UWB_ANCHORS_MAX must be defined in platformio.ini"
#endif

#ifndef TAG_NETWORK_WIFI_SCAN_MAX
#error "TAG_NETWORK_WIFI_SCAN_MAX must be defined in platformio.ini"
#endif

#ifndef TAG_UWB_SCAN_SNAPSHOT_UWB_ITEMS_MAX
#error "TAG_UWB_SCAN_SNAPSHOT_UWB_ITEMS_MAX must be defined in platformio.ini"
#endif

#ifndef TAG_UWB_SCAN_SNAPSHOT_WIFI_ITEMS_MAX
#error "TAG_UWB_SCAN_SNAPSHOT_WIFI_ITEMS_MAX must be defined in platformio.ini"
#endif

struct UWBScanSnapshotItemDTO
{
    uint64_t deltaTime = 0;
    gtl::stack_static<UWBAnchorMeasurementDTO, TAG_UWB_ANCHORS_MAX> anchors;

    UWBScanSnapshotItemDTO() = default;
    UWBScanSnapshotItemDTO(uint64_t deltaTime, const gtl::stack_static<UWBAnchorMeasurementDTO, TAG_UWB_ANCHORS_MAX> &anchors)
        : deltaTime(deltaTime)
    {
        common::utils::copyStackStatic(this->anchors, anchors);
    }

    UWBScanSnapshotItemDTO(const UWBScanSnapshotItemDTO &other)
    {

        deltaTime = other.deltaTime;
        common::utils::copyStackStatic(anchors, other.anchors);
    }

    UWBScanSnapshotItemDTO &operator=(const UWBScanSnapshotItemDTO &other)
    {
        if (this != &other)
        {
            deltaTime = other.deltaTime;
            common::utils::copyStackStatic(anchors, other.anchors);
        }
        return *this;
    }
};

struct WiFiScanSnapshotItemDTO
{
    uint64_t deltaTime = 0;
    gtl::stack_static<WiFiNetworkDTO, TAG_NETWORK_WIFI_SCAN_MAX> networks;

    WiFiScanSnapshotItemDTO() = default;
    WiFiScanSnapshotItemDTO(uint64_t deltaTime, const gtl::stack_static<WiFiNetworkDTO, TAG_NETWORK_WIFI_SCAN_MAX> &networks)
        : deltaTime(deltaTime)
    {
        common::utils::copyStackStatic(this->networks, networks);
    }

    WiFiScanSnapshotItemDTO(const WiFiScanSnapshotItemDTO &other)
        : deltaTime(other.deltaTime)
    {
        common::utils::copyStackStatic(networks, other.networks);
    }

    WiFiScanSnapshotItemDTO &operator=(const WiFiScanSnapshotItemDTO &other)
    {
        if (this != &other)
        {
            deltaTime = other.deltaTime;
            common::utils::copyStackStatic(networks, other.networks);
        }
        return *this;
    }
};

struct UWBScanSnapshotTelemetryDTO
{
    MacAddress macAddress;
    uint64_t timestamp = 0;
    gtl::stack_static<UWBScanSnapshotItemDTO, TAG_UWB_SCAN_SNAPSHOT_UWB_ITEMS_MAX> uwb;
    gtl::stack_static<WiFiScanSnapshotItemDTO, TAG_UWB_SCAN_SNAPSHOT_WIFI_ITEMS_MAX> scans;

    UWBScanSnapshotTelemetryDTO() = default;

    UWBScanSnapshotTelemetryDTO(
        const MacAddress &macAddress, uint64_t timestamp,
        const gtl::stack_static<UWBScanSnapshotItemDTO, TAG_UWB_SCAN_SNAPSHOT_UWB_ITEMS_MAX> &uwb,
        const gtl::stack_static<WiFiScanSnapshotItemDTO, TAG_UWB_SCAN_SNAPSHOT_WIFI_ITEMS_MAX> &scans)
        : macAddress(macAddress), timestamp(timestamp)
    {
        common::utils::copyStackStatic(this->uwb, uwb);
        common::utils::copyStackStatic(this->scans, scans);
    }

    UWBScanSnapshotTelemetryDTO(const UWBScanSnapshotTelemetryDTO &other)
        : macAddress(other.macAddress), timestamp(other.timestamp)
    {
        common::utils::copyStackStatic(uwb, other.uwb);
        common::utils::copyStackStatic(scans, other.scans);
    }

    UWBScanSnapshotTelemetryDTO &operator=(const UWBScanSnapshotTelemetryDTO &other)
    {
        if (this != &other)
        {
            macAddress = other.macAddress;
            timestamp = other.timestamp;

            common::utils::copyStackStatic(uwb, other.uwb);
            common::utils::copyStackStatic(scans, other.scans);
        }
        return *this;
    }
};