#pragma once
#include <Arduino.h>
#include <StringN.h>

class MacAddress
{
public:
    bool equals(const char *eui48Str) const;
    bool equals(const MacAddress &other) const;
    const char *getEUI48Str() const;
    const byte *getEUI48Bytes() const;
    void getEUI64Str() const;
    void getEUI64Bytes(byte *bytes) const;
    void getShortMacAddress(byte *bytes) const;
    uint16_t getShortMacAddress() const;
    void getShortBroadcast(byte *bytes) const;

    bool operator==(const MacAddress &other) const;
    bool operator!=(const MacAddress &other) const;
    bool operator==(const char *eui48Str) const;
    bool operator!=(const char *eui48Str) const;
    MacAddress &operator=(const char *eui48Str);
    MacAddress &operator=(const MacAddress &other);

    MacAddress();
    MacAddress(const char *eui48Str);
    MacAddress(const byte eui64Bytes[]);
    MacAddress(const MacAddress &other) = default;
    MacAddress(MacAddress &&other) = default;

private:
    StringN<13> addressStr;
    byte addressBytes[6];

    StringN<13> normalizeStr(const char *eui48Str) const;
    uint8_t toNibble(char c) const;
    bool convertToByte(const char *eui48Str, byte *bytes);
};
