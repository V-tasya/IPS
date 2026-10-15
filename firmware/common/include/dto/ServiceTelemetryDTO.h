#pragma once
#include <Arduino.h>
#include <StringN.h>
#include "MacAddress.h"

struct ServiceTelemetryDTO
{
    MacAddress macAddress;
    unsigned long timestamp;
    StringN<7> type;
    StringN<10> status;
    int errorCode;
    int batteryLevel;

    ServiceTelemetryDTO(const char *macAddressStr, unsigned long timestamp, const char *type, const char *status, int errorCode, int batteryLevel)
        : macAddress(macAddressStr), timestamp(timestamp), type(type), status(status), errorCode(errorCode), batteryLevel(batteryLevel) {}

    ServiceTelemetryDTO(const ServiceTelemetryDTO &other) = default;
    ServiceTelemetryDTO(ServiceTelemetryDTO &&other) = default;
};