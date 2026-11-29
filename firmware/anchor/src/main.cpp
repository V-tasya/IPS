#include <Arduino.h>
#include <GTimer.h>
#include "common/include/led/LedManager.h"
#include "common/include/logger/Logger.h"
#include "common/include/mqtt/MQTTManager.h"
#include "common/include/network/NetworkManager.h"
#include "common/include/time/TimeManager.h"
#include "common/include/task/TaskRunner.h"
#include "uwb/UWBManager.h"

#ifndef ANCHOR_SERVICE_TELEMETRY_INTERVAL_MS
#error "ANCHOR_SERVICE_TELEMETRY_INTERVAL_MS must be defined in platformio.ini"
#endif

enum class AnchorTask : uint8_t
{
    Idle,
    ServiceTelemetry,
    Count
};

enum class AnchorLedState : uint8_t
{
    NoNetwork = static_cast<uint8_t>(AnchorTask::Count),
    Count
};

struct TaskContext
{
    struct
    {
        GTimer<millis> triggerTimer{ANCHOR_SERVICE_TELEMETRY_INTERVAL_MS, false, GTMode::Interval};
        ServiceTelemetryDTO payload;
        bool payloadReady = false;
    } serviceTelemetry;
};

Logger &logger = Logger::init();
common::TimeManager &times = common::TimeManager::init(logger);
common::LedManager<AnchorLedState> led{logger, static_cast<AnchorLedState>(AnchorTask::Idle)};

common::NetworkManager &network = common::NetworkManager::init(logger);
MacAddress mac = MacAddress(network.getMacAddress());
common::MQTTManager &mqtt = common::MQTTManager::init(logger, mac);
anchor::UWBManager &uwb = anchor::UWBManager::init(logger, mac);

TaskContext taskContext;
common::TaskRunner<AnchorTask> tasks{AnchorTask::Idle};

void startServiceTelemetryTask();
void processServiceTelemetryTask();
void publishServiceTelemetry();

void setup()
{
    Serial.begin(115200);
    delay(1000);

    led.setBrightness(80);
    led.registerState(static_cast<AnchorLedState>(AnchorLedState::NoNetwork), LedColor::RED, LedMode::SOLID);
    led.registerState(static_cast<AnchorLedState>(AnchorTask::Idle), LedColor::GREEN, LedMode::SOLID);

    tasks.registerTask(
        AnchorTask::ServiceTelemetry, []()
        { return taskContext.serviceTelemetry.triggerTimer.tick(); }, startServiceTelemetryTask, processServiceTelemetryTask, {true});

    led.begin();
    times.begin();
    uwb.begin();
    network.begin();
    mqtt.begin();

    taskContext.serviceTelemetry.triggerTimer.start();
}

void loop()
{
    uwb.tick();
    network.tick();

    if (network.isConnected())
    {
        mqtt.tick();
    }

    if (times.isSynced())
    {
        tasks.tick();
    }

    publishServiceTelemetry();

    AnchorLedState ledState = static_cast<AnchorLedState>(tasks.active());
    if (!network.isConnected() && (tasks.active() == AnchorTask::Idle || tasks.active() == AnchorTask::ServiceTelemetry))
    {
        ledState = AnchorLedState::NoNetwork;
    }

    led.setState(ledState);
    led.tick();
}

void startServiceTelemetryTask()
{
    taskContext.serviceTelemetry.payload.timestamp = times.getUnixMillis();
    taskContext.serviceTelemetry.payload.macAddress = mac;
}

void processServiceTelemetryTask()
{
    taskContext.serviceTelemetry.payload.type = "anchor";
    taskContext.serviceTelemetry.payload.status = "active";
    taskContext.serviceTelemetry.payload.errorCode = 0; // TODO: пока отключен
    taskContext.serviceTelemetry.payload.batteryLevel = 50;
    taskContext.serviceTelemetry.payloadReady = true;
    tasks.finish();
}

void publishServiceTelemetry()
{
    if (!taskContext.serviceTelemetry.payloadReady)
    {
        return;
    }

    if (network.isConnected() && mqtt.isConnected())
    {
        mqtt.publishServiceTelemetry(taskContext.serviceTelemetry.payload);
    }

    taskContext.serviceTelemetry.payloadReady = false;
}