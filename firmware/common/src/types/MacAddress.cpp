#include "MacAddress.h"

    MacAddress::MacAddress(const char *macAddr) : address(normalize(macAddr)) {}

    StringN<13> MacAddress::normalize(const char *mac) const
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

    bool MacAddress::isBroadcast() const
    {
        return address == "FFFFFFFFFFFF";
    }

    bool MacAddress::equals(const char *mac) const
    {
        return strcmp(normalize(mac).c_str(), address.c_str()) == 0;
    }

    bool MacAddress::equals(const MacAddress &other) const
    {
        return strcmp(address.c_str(), other.address.c_str()) == 0;
    }

    const char *MacAddress::getMac() const
    {
        return address;
    }

    bool MacAddress::operator==(const MacAddress &other) const
    {
        return equals(other);
    }

    bool MacAddress::operator!=(const MacAddress &other) const
    {
        return !equals(other);
    }

    bool MacAddress::operator==(const char *mac) const
    {
        return equals(mac);
    }

    bool MacAddress::operator!=(const char *mac) const
    {
        return !equals(mac);
    }

    MacAddress &MacAddress::operator=(const char *macStr)
    {
        address = normalize(macStr);
        return *this;
    }
