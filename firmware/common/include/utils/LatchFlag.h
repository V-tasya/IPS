#pragma once

namespace common::utils
{
    class LatchFlag
    {
    public:
        void raise()
        {
            raised = true;
        }

        bool tick()
        {
            if (!raised)
            {
                return false;
            }

            raised = false;
            return true;
        }

    private:
        bool raised = false;
    };
}
