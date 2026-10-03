#pragma once
#include "common/include/network/NetworkManager.h"

namespace tag
{
    class NetworkManager : public common::NetworkManager
    {
    public:
        static NetworkManager &init(common::Logger &logger);
        
    private:
        NetworkManager() = delete;
        NetworkManager(common::Logger &logger);
    };
}
