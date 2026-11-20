#include <Arduino.h>
#include <GTL.h>
#include <GTimer.h>
#include <uButton.h>
#include "StackUtils.h"

#include "common/include/logger/Logger.h"
#include "common/include/time/TimeManager.h"
#include "mqtt/MQTTManager.h"
#include "network/NetworkManager.h"
#include "uwb/UWBManager.h"

#ifndef TAG_TASK_QUEUE_SIZE
#error "TAG_TASK_QUEUE_SIZE must be defined in platformio.ini"
#endif

#ifndef TAG_UWB_REALTIME_INTERVAL_MS
#error "TAG_UWB_REALTIME_INTERVAL_MS must be defined in platformio.ini"
#endif

#ifndef TAG_UWB_REALTIME_TIMEOUT_MS
#error "TAG_UWB_REALTIME_TIMEOUT_MS must be defined in platformio.ini"
#endif

#ifndef TAG_SCAN_SNAPSHOT_TIMEOUT_MS
#error "TAG_SCAN_SNAPSHOT_TIMEOUT_MS must be defined in platformio.ini"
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
    ScanConfig,
    ServiceTelemetry
};

struct TaskContext
{
    struct
    {
        uint64_t startTimeMs = 0;
        GTimer<millis> watchdogTimer{TAG_UWB_REALTIME_TIMEOUT_MS, false, GTMode::Overflow};
    } uwbRealtime;

    struct
    {
        uint64_t startTimeMs = 0;
    } serviceTelemetry;

    struct
    {
        uint64_t startTimeMs = 0;
        GTimer<millis> watchdogTimer{TAG_SCAN_SNAPSHOT_TIMEOUT_MS, false, GTMode::Overflow};
    } scanSnapshot;

    struct
    {
        gtl::stack_static<ScanConfigItemDTO, TAG_NETWORK_WIFI_SCAN_MAX> configs;
    } scanConfig;

    struct
    {
        uint64_t startTimeMs = 0;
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

struct TaskTriggers
{
    uButton scanBtn{BUTTON_1_PIN};
    GTimer<millis> uwbRealtimeTimer{TAG_UWB_REALTIME_INTERVAL_MS, false, GTMode::Interval};
    GTimer<millis> serviceTelemetryTimer{TAG_SERVICE_TELEMETRY_INTERVAL_MS, false, GTMode::Interval};
};

struct TaskRunner
{
    TagTask active = TagTask::Idle;
    gtl::fifo_static<TagTask, TAG_TASK_QUEUE_SIZE> queue;
};

struct TelemetryBuffers
{
    gtl::fifo_static<UWBScanSnapshotTelemetryDTO, TAG_UWB_SCAN_SNAPSHOT_BUFFER_SIZE> uwbScanSnapshots;
};

Logger &logger = Logger::init();
common::TimeManager &times = common::TimeManager::init(logger);
tag::NetworkManager &network = tag::NetworkManager::init(logger);
MacAddress mac = MacAddress(network.getMacAddress());
tag::MQTTManager &mqtt = tag::MQTTManager::init(logger, mac);
tag::UWBManager &uwb = tag::UWBManager::init(logger, mac);

TaskContext taskContext;
TaskTriggers triggers;
TaskRunner tasks;
TelemetryBuffers telemetryBuffers;

void finishActiveTask()
{
    tasks.active = TagTask::Idle;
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

    if (network.scanWiFiNetworksAsync(false))
    {
        taskContext.scanSnapshot.startTimeMs = nowMs;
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
            mqtt.publishScanSnapshotTelemetry(
                ScanSnapshotTelemetryDTO(
                    mac,
                    taskContext.scanSnapshot.startTimeMs,
                    networksFound));
        }
        taskContext.scanSnapshot.watchdogTimer.stop();
        finishActiveTask();
    }
    else if (scanState == ScanState::FAILED)
    {
        network.getScanWiFiNetworksAsyncResults();

        if (!watchdogExpired && !network.isBusy())
        {
            const uint64_t nowMs = times.getUnixMillis();
            if (network.scanWiFiNetworksAsync(false))
            {
                taskContext.scanSnapshot.startTimeMs = nowMs;
            }
        }
    }

    if (watchdogExpired && !network.isBusy())
    {
        taskContext.scanSnapshot.watchdogTimer.stop();
        finishActiveTask();
    }
}

void startUWBRealtimeTask()
{
    taskContext.uwbRealtime.watchdogTimer.start();
    const uint64_t nowMs = times.getUnixMillis();

    if (!uwb.isValidAnchors())
    {
        if (uwb.startScanAnchorsAsync())
        {
            taskContext.uwbRealtime.startTimeMs = nowMs;
        }
    }
    else
    {
        if (uwb.startRangingAnchorsAsync())
        {
            taskContext.uwbRealtime.startTimeMs = nowMs;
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
            mqtt.publishUWBRealtimeTelemetry(
                UWBRealtimeTelemetryDTO(
                    mac,
                    taskContext.uwbRealtime.startTimeMs,
                    results));
        }

        taskContext.uwbRealtime.watchdogTimer.stop();
        finishActiveTask();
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
            taskContext.uwbRealtime.startTimeMs = times.getUnixMillis();
        }
    }

    if (watchdogExpired && !uwb.isBusy())
    {
        taskContext.uwbRealtime.watchdogTimer.stop();
        finishActiveTask();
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
        finishActiveTask();
    }
}

void startServiceTelemetryTask()
{
    taskContext.serviceTelemetry.startTimeMs = times.getUnixMillis();
}

void processServiceTelemetryTask()
{
    if (network.isConnected() && mqtt.isConnected())
    {
        mqtt.publishServiceTelemetry(
            ServiceTelemetryDTO(
                mac,
                taskContext.serviceTelemetry.startTimeMs,
                "tag",
                "active",
                0,
                85));
    }
    finishActiveTask();
}

void startScanConfigTask()
{
}

void processScanConfigTask()
{
    network.setScanParam(taskContext.scanConfig.configs);
    finishActiveTask(); // TODO move in startScanConfigTask
}

bool enqueueTask(TagTask task)
{
    if (task == TagTask::Idle)
    {
        return false;
    }
    return tasks.queue.write(task);
}

void activateTask(TagTask nextTask)
{
    if (tasks.active == nextTask)
    {
        return;
    }

    tasks.active = nextTask;

    switch (nextTask)
    {
    case TagTask::Idle:
        break;
    case TagTask::UWBRealtime:
        startUWBRealtimeTask();
        break;
    case TagTask::ScanSnapshot:
        startScanSnapshotTask();
        break;
    case TagTask::UWBScanSnapshot:
        startUWBScanSnapshotTask();
        break;
    case TagTask::ScanConfig:
        startScanConfigTask();
        break;
    case TagTask::ServiceTelemetry:
        startServiceTelemetryTask();
        break;
    }
}

void processTask()
{
    if (tasks.active == TagTask::Idle &&
        !tasks.queue.isEmpty())
    {
        activateTask(tasks.queue.read());
    }

    switch (tasks.active)
    {
    case TagTask::Idle:
        break;
    case TagTask::UWBRealtime:
        processUWBRealtimeTask();
        break;
    case TagTask::ScanSnapshot:
        processScanSnapshotTask();
        break;
    case TagTask::UWBScanSnapshot:
        processUWBScanSnapshotTask();
        break;
    case TagTask::ScanConfig:
        processScanConfigTask();
        break;
    case TagTask::ServiceTelemetry:
        processServiceTelemetryTask();
        break;
    }
}

void processTaskTriggers()
{
    triggers.scanBtn.tick();

    if (triggers.scanBtn.click())
    {
        enqueueTask(TagTask::UWBScanSnapshot);
    }

    if (triggers.uwbRealtimeTimer.tick())
    {
        enqueueTask(TagTask::UWBRealtime);
    }

    if (triggers.serviceTelemetryTimer.tick())
    {
        enqueueTask(TagTask::ServiceTelemetry);
    }
}

void setup()
{
    Serial.begin(115200);
    delay(1000);

    uwb.begin();
    network.begin();
    mqtt.begin();
    times.begin();

    triggers.uwbRealtimeTimer.start();
    triggers.serviceTelemetryTimer.start();

    mqtt.setScanConfigCallback([](const auto &configs)
                               { common::utils::copyStackStatic(taskContext.scanConfig.configs, configs.configs);
                                 enqueueTask(TagTask::ScanConfig); });

    mqtt.setScanCmdCallback([]()
                            { enqueueTask(TagTask::ScanSnapshot); });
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
        processTaskTriggers();
        processTask();
    }

    if (network.isConnected() && mqtt.isConnected())
    {
        publishBufferedUWBScanSnapshots();
    }
}