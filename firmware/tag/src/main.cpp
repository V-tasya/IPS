#include <Arduino.h>
#include "common/include/logger/Logger.h"
#include "network/NetworkManager.h"
#include "uwb/UWBManager.h"
#include "GTimer.h"

Logger &logger = Logger::init();
tag::NetworkManager &network = tag::NetworkManager::init(logger);
MacAddress mac = MacAddress(network.getMacAddress());
tag::UWBManager &uwb = tag::UWBManager::init(logger, mac);
GTimer<millis> telemetryTimer(500, true, GTMode::Interval);
bool isInitialRangingStarted = false;
bool rangingResultLogged = false;
uint16_t value = 0;
void setup()
{
    Serial.begin(115200);
    delay(1000);

    uwb.begin();
    uwb.startScanAnchorsAsync();
}

void loop()
{
    uwb.tick();

    if (!isInitialRangingStarted && uwb.getScanAnchorsState() == UWBScanAnchorsState::Completed)
    {
        isInitialRangingStarted = true;
        rangingResultLogged = false;

        uwb.startRangingAnchorsAsync();
    }

    if (isInitialRangingStarted)
    {
        UWBRangingState rangingState = uwb.getRangingState();

        if (!rangingResultLogged && (rangingState == UWBRangingState::Completed || rangingState == UWBRangingState::Error))
        {
            rangingResultLogged = true;

            if (rangingState == UWBRangingState::Completed)
            {
                value++;
                auto results = uwb.getRangingAsyncResults();
                for (const auto &result : results)
                {

                    String256 buf;
                    buf.add(F("(UWBManager::loop) Ranging cycle result: number '"));
                    buf.add(value);
                    buf.add(F("' ShortMac: '"));
                    buf.add(result.macAddress.getShortMacStr());
                    buf.add(F("', Distance: '"));
                    buf.add(result.distance);
                    buf.add(F("' meters."));
                    Serial.println(buf);
                }
            }

            telemetryTimer.start();
        }

        if (rangingResultLogged && telemetryTimer.tick())
        {
            rangingResultLogged = false;
            uwb.startRangingAnchorsAsync();
        }
    }
}