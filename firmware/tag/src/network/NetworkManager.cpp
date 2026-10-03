#include "tag/include/network/NetworkManager.h"

namespace tag
{
    NetworkManager &NetworkManager::init(common::Logger &logger)
    {
        static NetworkManager instance(logger);
        return instance;
    }

    NetworkManager::NetworkManager(common::Logger &logger) : common::NetworkManager(logger)
    {
    }
}