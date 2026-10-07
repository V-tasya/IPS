#pragma once
#include <Arduino.h>

enum class ScanState : int8_t
{
    FAILED = -2,
    RUNNING = -1,
    COMPLETED = 0
};
