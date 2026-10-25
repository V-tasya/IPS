#include "MacAddress.h"

MacAddress::MacAddress(const char *eui48Str) : addressStr(normalizeStr(eui48Str)), addressBytes{0}
{
    convertToByte(addressStr.c_str(), addressBytes);
}

MacAddress::MacAddress(const byte eui64Bytes[]) : addressStr(), addressBytes{0}
{
    addressBytes[0] = eui64Bytes[0];
    addressBytes[1] = eui64Bytes[1];
    addressBytes[2] = eui64Bytes[2];
    addressBytes[3] = eui64Bytes[5];
    addressBytes[4] = eui64Bytes[6];
    addressBytes[5] = eui64Bytes[7];

    char rawBuf[18];
    snprintf(rawBuf, sizeof(rawBuf), "%02X:%02X:%02X:%02X:%02X:%02X",
             addressBytes[0], addressBytes[1], addressBytes[2],
             addressBytes[3], addressBytes[4], addressBytes[5]);

    addressStr = normalizeStr(rawBuf);
}

MacAddress::MacAddress() : addressStr(normalizeStr("00:00:00:00:00:00")), addressBytes{0}
{
}

uint8_t MacAddress::toNibble(char c) const
{
    if (c >= '0' && c <= '9')
    {
        return c - '0';
    }
    if (c >= 'a' && c <= 'f')
    {
        return c - 'a' + 10;
    }
    if (c >= 'A' && c <= 'F')
    {
        return c - 'A' + 10;
    }
    return 255;
}

StringN<13> MacAddress::normalizeStr(const char *mac) const
{
    StringN<13> result;
    size_t j = 0;
    for (size_t i = 0; mac[i] != '\0' && j < 12; ++i)
    {
        char c = mac[i];
        if (c != ':' && c != '-' && c != ' ' && c != '\t' && c != '\n' && c != '\r')
        {
            result[j++] = toupper(c);
        }
    }
    result[j] = '\0';
    return result;
}

bool MacAddress::convertToByte(const char *macStr, byte *bytes)
{
    for (uint16_t i = 0; i < 6; i++)
    {
        byte highNibble = toNibble(macStr[i * 3]);
        byte lowNibble = toNibble(macStr[i * 3 + 1]);

        if (highNibble == 255 || lowNibble == 255)
        {
            return false;
        }

        bytes[i] = (highNibble << 4) | lowNibble;
    }
    return true;
}

bool MacAddress::equals(const char *eui48Str) const
{
    return strcmp(normalizeStr(eui48Str).c_str(), addressStr.c_str()) == 0;
}

bool MacAddress::equals(const MacAddress &other) const
{
    return memcmp(addressBytes, other.addressBytes, 6) == 0;
}

const char *MacAddress::getEUI48Str() const
{
    return addressStr;
}

const byte *MacAddress::getEUI48Bytes() const
{
    return addressBytes;
}

void MacAddress::getEUI64Bytes(byte *bytes) const
{
    memcpy(bytes, addressBytes, 3);
    bytes[3] = 0xFF;
    bytes[4] = 0xFE;
    memcpy(bytes + 5, addressBytes + 3, 3);
}

void MacAddress::getShortMacAddress(byte *bytes) const
{
    bytes[0] = addressBytes[4];
    bytes[1] = addressBytes[5];
}

uint16_t MacAddress::getShortMacAddress() const
{
    return (static_cast<uint16_t>(addressBytes[4]) << 8) | addressBytes[5];
}

void MacAddress::getShortBroadcast(byte *bytes) const
{
    bytes[0] = 0xFF;
    bytes[1] = 0xFF;
}

bool MacAddress::operator==(const MacAddress &other) const
{
    return equals(other);
}

bool MacAddress::operator!=(const MacAddress &other) const
{
    return !equals(other);
}

bool MacAddress::operator==(const char *eui48Str) const
{
    return equals(eui48Str);
}

bool MacAddress::operator!=(const char *eui48Str) const
{
    return !equals(eui48Str);
}

MacAddress &MacAddress::operator=(const char *eui48Str)
{
    addressStr = normalizeStr(eui48Str);
    return *this;
}

MacAddress &MacAddress::operator=(const MacAddress &other)
{
    addressStr = other.addressStr;
    return *this;
}
