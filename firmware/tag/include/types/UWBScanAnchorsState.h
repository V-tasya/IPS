#pragma once
#include <Arduino.h>

enum class UWBScanAnchorsState : uint8_t
{
    Idle,
    Scanning,
    Completed,
    Error
};