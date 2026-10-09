#pragma once
#include <Arduino.h>
#include <StringN.h>

class MacAddress
{
public:
    bool isBroadcast() const;
    bool equals(const char *mac) const;
    bool equals(const MacAddress &other) const;
    const char *getMacAddressStr() const;
    uint16_t getShortMacAddress() const;

    bool operator==(const MacAddress &other) const;
    bool operator!=(const MacAddress &other) const;
    bool operator==(const char *mac) const;
    bool operator!=(const char *mac) const;
    MacAddress &operator=(const char *macStr);

    MacAddress(const char *mac);
    MacAddress(const MacAddress &other) = default;
    MacAddress(MacAddress &&other) = default;

private:
    StringN<13> address;
    StringN<13> normalize(const char *mac) const;
};
