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
    NoMQTT,
    Count
};

struct TaskContext
{
    struct
    {
        GTimer<millis> triggerTimer{TAG_UWB_REALTIME_INTERVAL_MS, false, GTMode::Interval};
        GTimer<millis> watchdogTimer{TAG_UWB_REALTIME_TIMEOUT_MS, false, GTMode::Overflow};
        UWBRealtimeTelemetryDTO payload;
        bool payloadReady = false;
    } uwbRealtime;

    struct
    {
        GTimer<millis> triggerTimer{TAG_SERVICE_TELEMETRY_INTERVAL_MS, false, GTMode::Interval};
        ServiceTelemetryDTO payload;
        bool payloadReady = false;
    } serviceTelemetry;

    struct
    {
        common::utils::LatchFlag triggerFlag;
        GTimer<millis> watchdogTimer{TAG_SCAN_SNAPSHOT_TIMEOUT_MS, false, GTMode::Overflow};
        ScanSnapshotTelemetryDTO payload;
        bool payloadReady = false;
        bool done = false;
    } scanSnapshot;

    struct
    {
        common::utils::LatchFlag triggerFlag;
        ScanConfigDTO configs;
    } scanConfig;

    struct
    {
        uButton triggerBtn{USER_SCAN_BUTTON_PIN};
        GTimer<millis> watchdogTimer{TAG_UWB_SCAN_SNAPSHOT_TIMEOUT_MS, false, GTMode::Overflow};
        UWBScanSnapshotTelemetryDTO payload;

        struct
        {
            uint64_t startTimeMs = 0;
        } uwb;

        struct
        {
            uint64_t startTimeMs = 0;
        } scans;

        gtl::fifo_static<UWBScanSnapshotTelemetryDTO, TAG_UWB_SCAN_SNAPSHOT_BUFFER_SIZE> uwbScanSnapshots;
    } uwbScanSnapshot;
};

Logger &logger = Logger::init();
common::TimeManager &times = common::TimeManager::init(logger);
common::LedManager<TagLedState> led{logger, static_cast<TagLedState>(TagTask::Idle)};

tag::NetworkManager &network = tag::NetworkManager::init(logger);
MacAddress mac = MacAddress(network.getMacAddress());
tag::MQTTManager &mqtt = tag::MQTTManager::init(logger, mac);
tag::UWBManager &uwb = tag::UWBManager::init(logger, mac);

TaskContext taskContext;
common::TaskRunner<TagTask> tasks{TagTask::Idle};

void startUWBRealtimeTask();
void processUWBRealtimeTask();
void publishUWBRealtimeTelemetry();

void startScanSnapshotTask();
void processScanSnapshotTask();
void publishScanSnapshotTelemetry();

void startUWBScanSnapshotTask();
void processUWBScanSnapshotTask();
void publishBufferedUWBScanSnapshotsTelemetry();

void startServiceTelemetryTask();
void processServiceTelemetryTask();
void publishServiceTelemetry();

void startScanConfigTask();
void processScanConfigTask();

void setup()
{
    Serial.begin(115200);
    delay(1000);

    led.setBrightness(80);
    led.registerState(static_cast<TagLedState>(TagLedState::NoNetwork), LedColor::RED, LedMode::SOLID);
    led.registerState(static_cast<TagLedState>(TagTask::Idle), LedColor::GREEN, LedMode::SOLID);
    led.registerState(static_cast<TagLedState>(TagTask::UWBRealtime), LedColor::GREEN, LedMode::SOLID);
    led.registerState(static_cast<TagLedState>(TagTask::ServiceTelemetry), LedColor::GREEN, LedMode::SOLID);

    led.registerState(static_cast<TagLedState>(TagTask::UWBScanSnapshot), LedColor::YELLOW, LedMode::BLINK, 120);

    led.registerState(static_cast<TagLedState>(TagTask::ScanSnapshot), {LedColor::CYAN, LedMode::BLINK, 120}, {LedColor::GREEN, LedMode::BLINK, 120}, {LedColor::RED, LedMode::BLINK, 120});
    // led.registerState(static_cast<TagLedState>(TagTask::UWBScanSnapshot), {LedColor::YELLOW, LedMode::BLINK, 120}, {LedColor::GREEN, LedMode::SOLID}, {LedColor::RED, LedMode::SOLID});

    tasks.registerTask(TagTask::UWBRealtime, []()
                       { return taskContext.uwbRealtime.triggerTimer.tick(); }, startUWBRealtimeTask, processUWBRealtimeTask, {true});

    tasks.registerTask(
        TagTask::ScanSnapshot, []()
        { return taskContext.scanSnapshot.triggerFlag.tick(); }, startScanSnapshotTask, processScanSnapshotTask, {false, true});

    tasks.registerTask(
        TagTask::UWBScanSnapshot, []()
        { taskContext.uwbScanSnapshot.triggerBtn.tick(); return taskContext.uwbScanSnapshot.triggerBtn.click(); }, startUWBScanSnapshotTask, processUWBScanSnapshotTask, {true});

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

    taskContext.uwbRealtime.triggerTimer.start();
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

    if (network.isConnected() && mqtt.isConnected())
    {
        publishScanSnapshotTelemetry();
        publishUWBRealtimeTelemetry();
        publishServiceTelemetry();
        publishBufferedUWBScanSnapshotsTelemetry();
    }

    TagLedState ledState = static_cast<TagLedState>(tasks.active());
    if (!network.isConnected() && (tasks.active() == TagTask::Idle || tasks.active() == TagTask::ServiceTelemetry || tasks.active() == TagTask::UWBRealtime))
    {
        ledState = TagLedState::NoNetwork;
    }

    led.setState(ledState);
    led.tick();
}

void startScanSnapshotTask()
{
    taskContext.scanSnapshot.watchdogTimer.start();
    taskContext.scanSnapshot.payload.scans.clear();
    taskContext.scanSnapshot.payloadReady = false;
    taskContext.scanSnapshot.done = false;
    
    const uint64_t nowMs = times.getUnixMillis();
    taskContext.scanSnapshot.payload.macAddress = mac;

    if (network.scanWiFiNetworksAsync())
    {
        taskContext.scanSnapshot.payload.timestamp = nowMs;
    }
}

void processScanSnapshotTask()
{
    const bool watchdogExpired = taskContext.scanSnapshot.watchdogTimer.tick();

    if (network.getScanState() == ScanState::COMPLETED)
    {
        const auto &networksFound = network.getScanWiFiNetworksAsyncResults();
        taskContext.scanSnapshot.payload.scans = networksFound;
        taskContext.scanSnapshot.payloadReady = true;
        taskContext.scanSnapshot.done = true;
        led.complete();
    }
    else if (!taskContext.scanSnapshot.done && (network.getScanState() == ScanState::FAILED || network.getScanState() == ScanState::IDLE))
    {
        if (!watchdogExpired && !network.isBusy())
        {
            network.getScanWiFiNetworksAsyncResults();
            const uint64_t nowMs = times.getUnixMillis(); 
            if (network.scanWiFiNetworksAsync())          
            {
                taskContext.scanSnapshot.payload.timestamp = nowMs;
            }
        }
        else if (watchdogExpired && !network.isBusy())
        {
            network.getScanWiFiNetworksAsyncResults();
            led.failed();
        }
    }

    if (!led.isShowingResult() && (taskContext.scanSnapshot.done || (watchdogExpired && !network.isBusy())))
    {
        taskContext.scanSnapshot.watchdogTimer.stop();
        tasks.finish();
    }
}

void publishScanSnapshotTelemetry()
{
    if (!taskContext.scanSnapshot.payloadReady)
    {
        return;
    }

    if (network.isConnected() && mqtt.isConnected())
    {
        mqtt.publishScanSnapshotTelemetry(taskContext.scanSnapshot.payload);
        taskContext.scanSnapshot.payloadReady = false;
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
        if (results.length() >= uwb.getMinRequiredAnchors())
        {
            taskContext.uwbRealtime.payload.anchors = results;
            taskContext.uwbRealtime.payloadReady = true;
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
    } // TODO проверить тут как работает uwbCycled
}

void publishUWBRealtimeTelemetry()
{
    if (!taskContext.uwbRealtime.payloadReady)
    {
        return;
    }

    if (network.isConnected() && mqtt.isConnected())
    {
        mqtt.publishUWBRealtimeTelemetry(taskContext.uwbRealtime.payload);
    }

    taskContext.uwbRealtime.payloadReady = false;
}

void startUWBScanSnapshotTask()
{
    if (!network.hasScanParam())
    {
        tasks.finish();
        return;
    } // TODO: сделать так чтобы ошибка эта покызывалась светодиодом

    const uint64_t nowMs = times.getUnixMillis();

    taskContext.uwbScanSnapshot.payload.timestamp = nowMs;
    taskContext.uwbScanSnapshot.payload.macAddress = mac;
    taskContext.uwbScanSnapshot.watchdogTimer.start();
    taskContext.uwbScanSnapshot.payload.uwb.clear();
    taskContext.uwbScanSnapshot.payload.scans.clear();

    const bool uwbStarted = uwb.isValidAnchors()
                                ? uwb.startRangingAnchorsAsync()
                                : uwb.startScanAnchorsAsync();
    if (uwbStarted)
    {
        taskContext.uwbScanSnapshot.uwb.startTimeMs = nowMs;
    }

    if (network.scanWiFiNetworksFilteredAsync())
    {
        taskContext.uwbScanSnapshot.scans.startTimeMs = nowMs;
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
        if (results.length() >= uwb.getMinRequiredAnchors() && taskContext.uwbScanSnapshot.payload.uwb.canAdd())
        {
            const uint64_t offsetMs = taskContext.uwbScanSnapshot.uwb.startTimeMs - taskContext.uwbScanSnapshot.payload.timestamp;
            taskContext.uwbScanSnapshot.payload.uwb.push(UWBScanSnapshotItemDTO(offsetMs, results));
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
        if (taskContext.uwbScanSnapshot.payload.scans.canAdd())
        {
            const uint64_t offsetMs = taskContext.uwbScanSnapshot.scans.startTimeMs - taskContext.uwbScanSnapshot.payload.timestamp;
            taskContext.uwbScanSnapshot.payload.scans.push(WiFiScanSnapshotItemDTO(offsetMs, networksFound));
        }
    }
    else if (network.getScanState() == ScanState::FAILED)
    {
        network.getScanWiFiNetworksAsyncResults();
    }

    const bool isUwbFull = common::utils::isStackStaticFull(taskContext.uwbScanSnapshot.payload.uwb);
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

    const bool isWifiFull = common::utils::isStackStaticFull(taskContext.uwbScanSnapshot.payload.scans);
    if (!watchdogExpired && !network.isBusy() && !isWifiFull)
    {
        if (network.scanWiFiNetworksFilteredAsync())
        {
            taskContext.uwbScanSnapshot.scans.startTimeMs = times.getUnixMillis();
        }
    }

    const bool isSnapshotFull = isUwbFull && isWifiFull;
    const bool canFinishByTimeout = watchdogExpired && !uwb.isBusy() && !network.isBusy();

    if (isSnapshotFull || canFinishByTimeout)
    {
        const bool hasData =
            !common::utils::isStackStaticEmpty(taskContext.uwbScanSnapshot.payload.uwb) &&
            !common::utils::isStackStaticEmpty(taskContext.uwbScanSnapshot.payload.scans);

        if (hasData)
        {
            taskContext.uwbScanSnapshot.uwbScanSnapshots.write(taskContext.uwbScanSnapshot.payload);
        }

        taskContext.uwbScanSnapshot.watchdogTimer.stop();
        tasks.finish();
    }
}

void publishBufferedUWBScanSnapshotsTelemetry()
{
    while (!taskContext.uwbScanSnapshot.uwbScanSnapshots.isEmpty())
    {
        UWBScanSnapshotTelemetryDTO &payload = taskContext.uwbScanSnapshot.uwbScanSnapshots.read();
        mqtt.publishUWBScanSnapshotTelemetry(payload);
    }
}

void startServiceTelemetryTask()
{
    taskContext.serviceTelemetry.payload.timestamp = times.getUnixMillis();
    taskContext.serviceTelemetry.payload.macAddress = mac;
}

void processServiceTelemetryTask()
{

    taskContext.serviceTelemetry.payload.type = "tag";
    taskContext.serviceTelemetry.payload.status = "active";
    taskContext.serviceTelemetry.payload.errorCode = 0; //TODO: пока отключен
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

void startScanConfigTask()
{
    network.setScanParam(taskContext.scanConfig.configs);
    tasks.finish();
}

void processScanConfigTask()
{
}
