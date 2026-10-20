#include "uwb/AnchorTable.h"

AnchorTable::AnchorTable() : anchors{0}, count(0)
{
    clear();
}

void AnchorTable::clear()
{
    memset(anchors, 0, sizeof(anchors));
    count = 0;
}

bool AnchorTable::empty() const
{
    return count == 0;
}

void AnchorTable::update(uint16_t shortAddress)
{
    uint32_t now = millis();

    for (uint8_t i = 0; i < count; i++)
    {
        if (anchors[i].shortAddress == shortAddress)
        {
            anchors[i].lastSeenMs = now;
            return;
        }
    }

    if (count < UWB_MAX_ANCHORS)
    {
        anchors[count].shortAddress = shortAddress;
        anchors[count].lastSeenMs = now;
        count++;
    }
}

bool AnchorTable::isAlive(uint16_t shortAddress, uint32_t timeoutMs) const
{
    uint32_t now = millis();

    for (uint8_t i = 0; i < count; i++)
    {
        if (anchors[i].shortAddress == shortAddress)
        {
            return (now - anchors[i].lastSeenMs <= timeoutMs);
        }
    }

    return false;
}

uint8_t AnchorTable::getCount() const
{
    return count;
}

uint16_t AnchorTable::getShortAddress(uint8_t index) const
{
    assert(index < count);
    return anchors[index].shortAddress;
}

void AnchorTable::getShortAddressBytes(uint8_t index, uint8_t *dest) const
{
    assert(index < count);
    uint16_t addr = anchors[index].shortAddress;
    memcpy(dest, &addr, 2);
}