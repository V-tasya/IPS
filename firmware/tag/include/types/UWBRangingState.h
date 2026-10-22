#pragma once
#include <Arduino.h>

enum class UWBRangingState : uint8_t
{
    Idle,
    Ranging,
    Completed,
    Error
};
