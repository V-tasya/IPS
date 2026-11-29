#pragma once

#include <Arduino.h>
#include <array>
#include "MacAddress.h"

#ifndef TAG_UWB_ANCHORS_MAX
#error "TAG_UWB_ANCHORS_MAX must be defined in platformio.ini"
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

    using iterator = std::array<AnchorInfo, TAG_UWB_ANCHORS_MAX>::iterator;
    using const_iterator = std::array<AnchorInfo, TAG_UWB_ANCHORS_MAX>::const_iterator;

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
    std::array<AnchorInfo, TAG_UWB_ANCHORS_MAX> anchors;
    uint8_t maxErrorsCount;
    uint8_t minRequiredCount;
    size_t activeCount;
};
