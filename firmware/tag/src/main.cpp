#include <Arduino.h>
#include <GTL.h>
#include <GTimer.h>
#include <uButton.h>
#include "StackUtils.h"
#include "LatchFlag.h"

#include "common/include/logger/Logger.h"
#include "common/include/time/TimeManager.h"
#include "common/include/task/TaskRunner.h"
#include "common/include/led/LedManager.h"
#include "mqtt/MQTTManager.h"
#include "network/NetworkManager.h"
#include "uwb/UWBManager.h"

#ifndef TAG_UWB_REALTIME_INTERVAL_MS
#error "TAG_UWB_REALTIME_INTERVAL_MS must be defined in platformio.ini"
#endif

#ifndef TAG_UWB_REALTIME_TIMEOUT_MS
#error "TAG_UWB_REALTIME_TIMEOUT_MS must be defined in platformio.ini"
#endif

#ifndef TAG_SCAN_SNAPSHOT_TIMEOUT_MS
#error "TAG_SCAN_SNAPSHOT_TIMEOUT_MS must be defined in platformio.ini"
#endif

#ifndef USER_SCAN_BUTTON_PIN
#error "USER_SCAN_BUTTON_PIN must be defined in platformio.ini"
#endif

#ifndef TAG_UWB_SCAN_SNAPSHOT_TIMEOUT_MS
#error "TAG_UWB_SCAN_SNAPSHOT_TIMEOUT_MS must be defined in platformio.ini"
#endif

#ifndef TAG_UWB_SCAN_SNAPSHOT_BUFFER_SIZE
#error "TAG_UWB_SCAN_SNAPSHOT_BUFFER_SIZE must be defined in platformio.ini"
#endif

#ifndef TAG_SERVICE_TELEMETRY_INTERVAL_MS
#error "TAG_SERVICE_TELEMETRY_INTERVAL_MS must be defined in platformio.ini"
#endif

enum class TagTask : uint8_t
{
    Idle,
    ScanSnapshot,
    UWBScanSnapshot,
    UWBRealtime,
    ServiceTelemetry,
    ScanConfig,
    Count
};

enum class TagLedState : uint8_t
{
    NoNetwork = static_cast<uint8_t>(TagTask::Count),
    Count
};

struct TaskContext
{
    struct
    {
        GTimer<millis> triggerTimer{TAG_UWB_REALTIME_INTERVAL_MS, false, GTMode::Interval};
        GTimer<millis> watchdogTimer{TAG_UWB_REALTIME_TIMEOUT_MS, false, GTMode::Overflow};
        UWBRealtimeTelemetryDTO payload;
    } uwbRealtime;

    struct
    {
        GTimer<millis> triggerTimer{TAG_SERVICE_TELEMETRY_INTERVAL_MS, false, GTMode::Interval};
        ServiceTelemetryDTO payload;
    } serviceTelemetry;

    struct
    {
        common::utils::LatchFlag triggerFlag;
        GTimer<millis> watchdogTimer{TAG_SCAN_SNAPSHOT_TIMEOUT_MS, false, GTMode::Overflow};
        ScanSnapshotTelemetryDTO payload;
    } scanSnapshot;

    struct
    {
        common::utils::LatchFlag triggerFlag;
        ScanConfigDTO configs;
    } scanConfig;

    struct
    {

        uint64_t startTimeMs = 0;
        uButton triggerBtn{USER_SCAN_BUTTON_PIN};
        GTimer<millis> watchdogTimer{TAG_UWB_SCAN_SNAPSHOT_TIMEOUT_MS, false, GTMode::Overflow};

        struct
        {
            uint64_t startTimeMs = 0;
            gtl::stack_static<UWBScanSnapshotItemDTO, TAG_UWB_SCAN_SNAPSHOT_UWB_ITEMS_MAX> items;
        } uwb;

        struct
        {
            uint64_t startTimeMs = 0;
            gtl::stack_static<WiFiScanSnapshotItemDTO, TAG_UWB_SCAN_SNAPSHOT_WIFI_ITEMS_MAX> items;
        } wifi;
    } uwbScanSnapshot;
};

struct TelemetryBuffers
{
    gtl::fifo_static<UWBScanSnapshotTelemetryDTO, TAG_UWB_SCAN_SNAPSHOT_BUFFER_SIZE> uwbScanSnapshots;
};

Logger &logger = Logger::init();
common::TimeManager &times = common::TimeManager::init(logger);
common::LedManager<TagLedState> led{logger, static_cast<TagLedState>(TagTask::Idle)};

tag::NetworkManager &network = tag::NetworkManager::init(logger);
MacAddress mac = MacAddress(network.getMacAddress());
tag::MQTTManager &mqtt = tag::MQTTManager::init(logger, mac);
tag::UWBManager &uwb = tag::UWBManager::init(logger, mac);

TaskContext taskContext;
TelemetryBuffers telemetryBuffers;
common::TaskRunner<TagTask> tasks{TagTask::Idle};

void startUWBRealtimeTask();
void processUWBRealtimeTask();

void startScanSnapshotTask();
void processScanSnapshotTask();

void startUWBScanSnapshotTask();
void processUWBScanSnapshotTask();

void startScanConfigTask();
void processScanConfigTask();

void startServiceTelemetryTask();
void processServiceTelemetryTask();

void publishBufferedUWBScanSnapshots();

void setup()
{
    Serial.begin(115200);
    delay(1000);

    led.registerState(static_cast<TagLedState>(TagLedState::NoNetwork), LedColor::RED, LedMode::SOLID);
    led.registerState(static_cast<TagLedState>(TagTask::Idle), LedColor::GREEN, LedMode::SOLID);
    led.registerState(static_cast<TagLedState>(TagTask::UWBRealtime), LedColor::GREEN, LedMode::SOLID);
    led.registerState(static_cast<TagLedState>(TagTask::ServiceTelemetry), LedColor::GREEN, LedMode::SOLID);

    led.registerState(static_cast<TagLedState>(TagTask::ScanSnapshot), LedColor::CYAN, LedMode::BLINK, 250);
    led.registerState(static_cast<TagLedState>(TagTask::UWBScanSnapshot), LedColor::YELLOW, LedMode::BLINK, 120);

    tasks.registerTask(TagTask::UWBRealtime, []()
                       { return taskContext.uwbRealtime.triggerTimer.tick(); }, startUWBRealtimeTask, processUWBRealtimeTask, {true});

    tasks.registerTask(
        TagTask::ScanSnapshot, []()
        { return taskContext.scanSnapshot.triggerFlag.tick(); }, startScanSnapshotTask, processScanSnapshotTask, {false, true});

    tasks.registerTask(
        TagTask::UWBScanSnapshot, []()
        { taskContext.uwbScanSnapshot.triggerBtn.tick(); return taskContext.uwbScanSnapshot.triggerBtn.click(); }, startUWBScanSnapshotTask, processUWBScanSnapshotTask);

    tasks.registerTask(
        TagTask::ScanConfig, []()
        { return taskContext.scanConfig.triggerFlag.tick(); }, startScanConfigTask, processScanConfigTask, {false, true});

    tasks.registerTask(
        TagTask::ServiceTelemetry, []()
        { return taskContext.serviceTelemetry.triggerTimer.tick(); }, startServiceTelemetryTask, processServiceTelemetryTask, {true});

    mqtt.setScanConfigCallback([](const auto &configs)
                               {
                                   taskContext.scanConfig.configs = configs;
                                   taskContext.scanConfig.triggerFlag.raise(); });

    mqtt.setScanCmdCallback([]()
                            { taskContext.scanSnapshot.triggerFlag.raise(); });

    led.begin();
    times.begin();
    uwb.begin();
    network.begin();
    mqtt.begin();

    // taskContext.uwbRealtime.triggerTimer.start();
    // taskContext.serviceTelemetry.triggerTimer.start();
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

        if (network.isConnected() && mqtt.isConnected())
    {
        publishBufferedUWBScanSnapshots();
    }

    TagLedState ledState = static_cast<TagLedState>(tasks.active());
    if (!network.isConnected() && (tasks.active() == TagTask::Idle || tasks.active() == TagTask::ServiceTelemetry || tasks.active() == TagTask::UWBRealtime))
    {
        ledState = TagLedState::NoNetwork;
    }

    led.setState(ledState);
    led.tick();
}

void publishBufferedUWBScanSnapshots()
{
    while (!telemetryBuffers.uwbScanSnapshots.isEmpty())
    {
        UWBScanSnapshotTelemetryDTO &payload = telemetryBuffers.uwbScanSnapshots.read();
        mqtt.publishUWBScanSnapshotTelemetry(payload);
    }
}

void startScanSnapshotTask()
{
    taskContext.scanSnapshot.watchdogTimer.start();
    const uint64_t nowMs = times.getUnixMillis();
    taskContext.scanSnapshot.payload.macAddress = mac;

    if (network.scanWiFiNetworksAsync(false))
    {
        taskContext.scanSnapshot.payload.timestamp = nowMs;
    }
}

void processScanSnapshotTask()
{
    const bool watchdogExpired = taskContext.scanSnapshot.watchdogTimer.tick();
    const ScanState scanState = network.getScanState();

    if (scanState == ScanState::COMPLETED)
    {
        const auto &networksFound = network.getScanWiFiNetworksAsyncResults();
        if (network.isConnected() && mqtt.isConnected())
        {
            taskContext.scanSnapshot.payload.scans = networksFound;
            mqtt.publishScanSnapshotTelemetry(taskContext.scanSnapshot.payload);
        }
        taskContext.scanSnapshot.watchdogTimer.stop();
        tasks.finish();
    }
    else if (scanState == ScanState::FAILED)
    {
        network.getScanWiFiNetworksAsyncResults();

        if (!watchdogExpired && !network.isBusy())
        {
            const uint64_t nowMs = times.getUnixMillis();
            if (network.scanWiFiNetworksAsync(false))
            {
                taskContext.scanSnapshot.payload.timestamp = nowMs;
            }
        }
    }

    if (watchdogExpired && !network.isBusy())
    {
        taskContext.scanSnapshot.watchdogTimer.stop();
        tasks.finish();
    }
}

void startUWBRealtimeTask()
{
    taskContext.uwbRealtime.watchdogTimer.start();
    const uint64_t nowMs = times.getUnixMillis();
    taskContext.uwbRealtime.payload.macAddress = mac;

    if (!uwb.isValidAnchors())
    {
        if (uwb.startScanAnchorsAsync())
        {
            taskContext.uwbRealtime.payload.timestamp = nowMs;
        }
    }
    else
    {
        if (uwb.startRangingAnchorsAsync())
        {
            taskContext.uwbRealtime.payload.timestamp = nowMs;
        }
    }
}

void processUWBRealtimeTask()
{
    const bool watchdogExpired = taskContext.uwbRealtime.watchdogTimer.tick();
    bool uwbCycleFinished = false;

    if (uwb.getScanAnchorsState() == UWBScanAnchorsState::Completed)
    {
        uwb.getScanAsyncResults();
        uwbCycleFinished = true;
    }
    else if (uwb.getScanAnchorsState() == UWBScanAnchorsState::Error)
    {
        uwb.getScanAsyncResults();
        uwbCycleFinished = true;
    }

    if (uwb.getRangingState() == UWBRangingState::Completed)
    {
        const auto &results = uwb.getRangingAsyncResults();
        if (results.length() >= uwb.getMinRequiredAnchors() &&
            network.isConnected() && mqtt.isConnected())
        {
            taskContext.uwbRealtime.payload.anchors = results;
            mqtt.publishUWBRealtimeTelemetry(taskContext.uwbRealtime.payload);
        }

        taskContext.uwbRealtime.watchdogTimer.stop();
        tasks.finish();
        return;
    }
    else if (uwb.getRangingState() == UWBRangingState::Error)
    {
        uwb.getRangingAsyncResults();
        uwbCycleFinished = true;
    }

    if (!watchdogExpired && !uwb.isBusy())
    {
        const bool started = uwb.isValidAnchors()
                                 ? uwb.startRangingAnchorsAsync()
                                 : uwb.startScanAnchorsAsync();
        if (started && uwbCycleFinished)
        {
            taskContext.uwbRealtime.payload.timestamp = times.getUnixMillis();
        }
    }

    if (watchdogExpired && !uwb.isBusy())
    {
        taskContext.uwbRealtime.watchdogTimer.stop();
        tasks.finish();
    }
}

void startUWBScanSnapshotTask()
{
    const uint64_t nowMs = times.getUnixMillis();

    taskContext.uwbScanSnapshot.startTimeMs = nowMs;
    taskContext.uwbScanSnapshot.watchdogTimer.start();
    taskContext.uwbScanSnapshot.uwb.items.clear();
    taskContext.uwbScanSnapshot.wifi.items.clear();

    const bool uwbStarted = uwb.isValidAnchors()
                                ? uwb.startRangingAnchorsAsync()
                                : uwb.startScanAnchorsAsync();
    if (uwbStarted)
    {
        taskContext.uwbScanSnapshot.uwb.startTimeMs = nowMs;
    }

    if (network.scanWiFiNetworksAsync(true))
    {
        taskContext.uwbScanSnapshot.wifi.startTimeMs = nowMs;
    }
}

void processUWBScanSnapshotTask()
{
    const bool watchdogExpired = taskContext.uwbScanSnapshot.watchdogTimer.tick();
    bool uwbCycleFinished = false;

    if (uwb.getScanAnchorsState() == UWBScanAnchorsState::Completed)
    {
        uwb.getScanAsyncResults();
    }

    if (uwb.getRangingState() == UWBRangingState::Completed)
    {
        const auto &results = uwb.getRangingAsyncResults();
        if (results.length() >= uwb.getMinRequiredAnchors() &&
            taskContext.uwbScanSnapshot.uwb.items.canAdd())
        {
            const uint64_t offsetMs = taskContext.uwbScanSnapshot.uwb.startTimeMs -
                                      taskContext.uwbScanSnapshot.startTimeMs;
            taskContext.uwbScanSnapshot.uwb.items.push(UWBScanSnapshotItemDTO(offsetMs, results));
        }
        uwbCycleFinished = true;
    }
    else if (uwb.getRangingState() == UWBRangingState::Error)
    {
        uwb.getRangingAsyncResults();
        uwbCycleFinished = true;
    }

    if (network.getScanState() == ScanState::COMPLETED)
    {
        const auto &networksFound = network.getScanWiFiNetworksAsyncResults();
        if (taskContext.uwbScanSnapshot.wifi.items.canAdd())
        {
            const uint64_t offsetMs = taskContext.uwbScanSnapshot.wifi.startTimeMs -
                                      taskContext.uwbScanSnapshot.startTimeMs;
            taskContext.uwbScanSnapshot.wifi.items.push(WiFiScanSnapshotItemDTO(offsetMs, networksFound));
        }
    }
    else if (network.getScanState() == ScanState::FAILED)
    {
        network.getScanWiFiNetworksAsyncResults();
    }

    const bool isUwbFull = common::utils::isStackStaticFull(taskContext.uwbScanSnapshot.uwb.items);
    if (!watchdogExpired && !uwb.isBusy() && !isUwbFull)
    {
        const bool started = !uwb.isValidAnchors()
                                 ? uwb.startScanAnchorsAsync()
                                 : uwb.startRangingAnchorsAsync();
        if (started && uwbCycleFinished)
        {
            taskContext.uwbScanSnapshot.uwb.startTimeMs = times.getUnixMillis();
        }
    }

    const bool isWifiFull = common::utils::isStackStaticFull(taskContext.uwbScanSnapshot.wifi.items);
    if (!watchdogExpired && !network.isBusy() && !isWifiFull)
    {
        if (network.scanWiFiNetworksAsync(true))
        {
            taskContext.uwbScanSnapshot.wifi.startTimeMs = times.getUnixMillis();
        }
    }

    const bool isSnapshotFull = isUwbFull && isWifiFull;
    const bool canFinishByTimeout = watchdogExpired && !uwb.isBusy() && !network.isBusy();

    if (isSnapshotFull || canFinishByTimeout)
    {
        const bool hasData =
            !common::utils::isStackStaticEmpty(taskContext.uwbScanSnapshot.uwb.items) ||
            !common::utils::isStackStaticEmpty(taskContext.uwbScanSnapshot.wifi.items);

        if (hasData)
        {
            telemetryBuffers.uwbScanSnapshots.write(
                UWBScanSnapshotTelemetryDTO(
                    mac,
                    taskContext.uwbScanSnapshot.startTimeMs,
                    taskContext.uwbScanSnapshot.uwb.items,
                    taskContext.uwbScanSnapshot.wifi.items));
        }

        taskContext.uwbScanSnapshot.watchdogTimer.stop();
        tasks.finish();
    }
}

void startServiceTelemetryTask()
{
    taskContext.serviceTelemetry.payload.timestamp = times.getUnixMillis();
    taskContext.serviceTelemetry.payload.macAddress = mac;
}

void processServiceTelemetryTask()
{
    if (network.isConnected() && mqtt.isConnected())
    {
        taskContext.serviceTelemetry.payload.type = "tag";
        taskContext.serviceTelemetry.payload.status = "active";
        taskContext.serviceTelemetry.payload.errorCode = 0;
        taskContext.serviceTelemetry.payload.batteryLevel = 85;
        mqtt.publishServiceTelemetry(taskContext.serviceTelemetry.payload);
    }
    tasks.finish();
}

void startScanConfigTask()
{
}

void processScanConfigTask()
{
    network.setScanParam(taskContext.scanConfig.configs);
    tasks.finish(); // TODO move in startScanConfigTask
}
