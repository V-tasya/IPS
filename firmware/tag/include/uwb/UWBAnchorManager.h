#pragma once

#include <Arduino.h>
#include <array>
#include "MacAddress.h"

#ifndef UWB_ANCHOR_MANAGER_MAX_ANCHORS
#define UWB_ANCHOR_MANAGER_MAX_ANCHORS 10
#endif

class UWBAnchorManager
{
public:
    struct AnchorInfo
    {
        MacAddress macAddress;
        uint8_t errorsCount;
        bool updatePending;
    };

    UWBAnchorManager(uint8_t maxErrorsCount, uint8_t minRequiredCount);

    using iterator = std::array<AnchorInfo, UWB_ANCHOR_MANAGER_MAX_ANCHORS>::iterator;
    using const_iterator = std::array<AnchorInfo, UWB_ANCHOR_MANAGER_MAX_ANCHORS>::const_iterator;

    bool create(const byte eui64Bytes[]);
    bool update(uint16_t shortMacAddress);
    void tick();
    void clear();

    bool isValid() const;

    iterator begin();
    iterator end();
    const_iterator begin() const;
    const_iterator end() const;

    size_t getActiveCount() const;
    uint8_t getMinRequiredCount() const;
    uint8_t getErrorsCount(uint16_t shortMacAddress) const;
    MacAddress getMacAddress(uint16_t shortMacAddress) const;

    bool exists(uint16_t shortMacAddress) const;

private:
    std::array<AnchorInfo, UWB_ANCHOR_MANAGER_MAX_ANCHORS> anchors;
    uint8_t maxErrorsCount;
    uint8_t minRequiredCount;
    size_t activeCount;
};
