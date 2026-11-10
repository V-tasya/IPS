#pragma once
#include <Arduino.h>
#include <StringN.h>

namespace common::utils
{
    inline StringN<64> makeTopic(const char *base, const char *deviceMac, const char *path)
    {
        StringN<64> topic;
        topic.add(base);
        topic.add(deviceMac);
        topic.add(path);
        return topic;
    }
}
