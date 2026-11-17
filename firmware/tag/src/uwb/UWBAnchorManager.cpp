#include "uwb/UWBAnchorManager.h"

UWBAnchorManager::UWBAnchorManager(uint8_t maxErrorsCount, uint8_t minRequiredCount)
    : maxErrorsCount(maxErrorsCount), minRequiredCount(minRequiredCount), activeCount(0),anchors()
{
}

UWBAnchorManager::iterator UWBAnchorManager::begin()
{
    return anchors.begin();
}

UWBAnchorManager::iterator UWBAnchorManager::end()
{
    return anchors.begin() + activeCount;
}

UWBAnchorManager::const_iterator UWBAnchorManager::begin() const
{
    return anchors.begin();
}

UWBAnchorManager::const_iterator UWBAnchorManager::end() const
{
    return anchors.begin() + activeCount;
}

bool UWBAnchorManager::update(uint16_t shortMacAddress)
{
    for (size_t i = 0; i < activeCount; ++i)
    {
        if (anchors[i].macAddress.getShortMacAddress() == shortMacAddress)
        {
            anchors[i].updatePending = true;
            return true;
        }
    }

    return false;
}

bool UWBAnchorManager::create(const byte eui64Bytes[])
{
    MacAddress mac(eui64Bytes);
    for (size_t i = 0; i < activeCount; ++i)
    {
        if (anchors[i].macAddress == mac)
        {
            anchors[i].updatePending = true;
            return true;
        }
    }

    if (activeCount < UWB_ANCHOR_MANAGER_MAX_ANCHORS)
    {
        anchors[activeCount] = {mac, 0, true};
        activeCount++;
        return true;
    }

    return false;
}

void UWBAnchorManager::tick()
{
    for (size_t i = 0; i < activeCount;)
    {
        if (anchors[i].updatePending)
        {
            anchors[i].updatePending = false;
            anchors[i].errorsCount = 0;
            ++i;
            continue;
        }

        if (anchors[i].errorsCount < UINT8_MAX)
        {
            anchors[i].errorsCount++;
        }

        if (anchors[i].errorsCount > maxErrorsCount)
        {
            for (size_t j = i; j + 1 < activeCount; ++j)
            {
                anchors[j] = anchors[j + 1];
            }
            --activeCount;
            continue;
        }

        ++i;
    }
}

size_t UWBAnchorManager::getActiveCount() const
{
    return activeCount;
}

uint8_t UWBAnchorManager::getMinRequiredCount() const
{
    return minRequiredCount;
}

bool UWBAnchorManager::isValid() const
{
    return activeCount >= minRequiredCount;
}

bool UWBAnchorManager::exists(uint16_t shortMacAddress) const
{
    for (size_t i = 0; i < activeCount; ++i)
    {
        if (anchors[i].macAddress.getShortMacAddress() == shortMacAddress)
        {
            return true;
        }
    }
    return false;
}

MacAddress UWBAnchorManager::getMacAddress(uint16_t shortMacAddress) const
{
    for (size_t i = 0; i < activeCount; ++i)
    {
        if (anchors[i].macAddress.getShortMacAddress() == shortMacAddress)
        {
            return anchors[i].macAddress;
        }
    }

    return MacAddress();
}

uint8_t UWBAnchorManager::getErrorsCount(uint16_t shortMacAddress) const
{
    for (size_t i = 0; i < activeCount; ++i)
    {
        if (anchors[i].macAddress.getShortMacAddress() == shortMacAddress)
        {
            return anchors[i].errorsCount;
        }
    }
    return 0;
}

void UWBAnchorManager::clear()
{
    activeCount = 0;
}