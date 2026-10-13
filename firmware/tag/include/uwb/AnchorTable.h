#pragma once
#include <Arduino.h>

#ifndef UWB_MAX_ANCHORS
#define UWB_MAX_ANCHORS 4
#endif

class AnchorTable
{
public:
    struct AnchorRecord
    {
        uint16_t shortAddress;
        uint32_t lastSeenMs;
    };

    AnchorTable();

    void clear();
    bool empty() const;

    void update(uint16_t shortAddress);
    bool isAlive(uint16_t shortAddress, uint32_t timeoutMs) const;

    uint8_t getCount() const;
    uint16_t getShortAddress(uint8_t index) const;
    void getShortAddressBytes(uint8_t index, uint8_t *dest) const;

private:
    AnchorRecord anchors[UWB_MAX_ANCHORS];
    uint8_t count;
};
