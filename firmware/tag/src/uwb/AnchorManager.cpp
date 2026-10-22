#include "uwb/AnchorManager.h"

AnchorManager::AnchorManager(uint8_t maxErrorsCount)
    : maxErrorsCount(maxErrorsCount), activeCount(0)
{
}

AnchorManager::iterator AnchorManager::begin()
{
    return anchors.begin();
}

AnchorManager::iterator AnchorManager::end()
{
    return anchors.begin() + activeCount;
}

AnchorManager::const_iterator AnchorManager::begin() const
{
    return anchors.begin();
}

AnchorManager::const_iterator AnchorManager::end() const
{
    return anchors.begin() + activeCount;
}

bool AnchorManager::update(uint16_t shortMacAddress)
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

void AnchorManager::tick()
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

size_t AnchorManager::getActiveCount() const
{
    return activeCount;
}

bool AnchorManager::exists(uint16_t shortMacAddress) const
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

uint8_t AnchorManager::getErrorsCount(uint16_t shortMacAddress) const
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

void AnchorManager::clear()
{
    activeCount = 0;
}