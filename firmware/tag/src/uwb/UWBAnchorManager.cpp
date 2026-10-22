#include "uwb/UWBAnchorManager.h"

UWBAnchorManager::UWBAnchorManager(uint8_t maxErrorsCount)
    : maxErrorsCount(maxErrorsCount), activeCount(0)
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
        if (anchors[i].shortMacAddress == shortMacAddress)
        {
            anchors[i].updatePending = true;
            return true;
        }
    }

    if (activeCount < UWB_ANCHOR_MANAGER_MAX_ANCHORS)
    {
        anchors[activeCount] = {shortMacAddress, 0, true};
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

bool UWBAnchorManager::exists(uint16_t shortMacAddress) const
{
    for (size_t i = 0; i < activeCount; ++i)
    {
        if (anchors[i].shortMacAddress == shortMacAddress)
        {
            return true;
        }
    }
    return false;
}

uint8_t UWBAnchorManager::getErrorsCount(uint16_t shortMacAddress) const
{
    for (size_t i = 0; i < activeCount; ++i)
    {
        if (anchors[i].shortMacAddress == shortMacAddress)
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