#pragma once
#include <Arduino.h>
#include <StringN.h>
#include "MacAddress.h"

struct ServiceTelemetryDTO
{
    MacAddress macAddress;
    uint64_t timestamp = 0;
    StringN<7> type;
    StringN<10> status;
    int8_t errorCode = 0;
    uint8_t batteryLevel = 0;

    ServiceTelemetryDTO() = default;
    ServiceTelemetryDTO(const MacAddress &macAddress, uint64_t timestamp, const char *type, const char *status, int8_t errorCode, uint8_t batteryLevel)
        : macAddress(macAddress), timestamp(timestamp), type(type), status(status), errorCode(errorCode), batteryLevel(batteryLevel) {}

    ServiceTelemetryDTO(const ServiceTelemetryDTO &other) = default;
};