#pragma once
#include <Arduino.h>
#include "UWBMeasurement.h"


#ifndef UWB_MAX_ANCHORS
#define UWB_MAX_ANCHORS 4
#endif

class MeasurementTable
{
public:
    MeasurementTable();

    void clear();
    void set(uint8_t index, float distance);
    void invalidate(uint8_t index);
    
    const UwbMeasurement& get(uint8_t index) const;
    const UwbMeasurement* data() const;

private:
    UwbMeasurement records[UWB_MAX_ANCHORS];
};