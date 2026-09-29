#pragma once
#include <Arduino.h>
#include <StringN.h>

class MacAddress
{
public:
    static MacAddress &init(const char *macAddr);
    bool isBroadcast(const char *mac) const;
    bool equals(const char *mac) const;
    const char *getMac() const;

private:
    const StringN<13> address;
    const StringN<13> broadcast;
    StringN<13> normalize(const char *mac) const;
    MacAddress(const char *macAddr);
    MacAddress() = delete;
};

