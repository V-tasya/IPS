#pragma once
#include "common/include/mqtt/MQTTManager.h"
#include "MQTTTopics.h"
#include "ScanSnapshotTelemetryDTO.h"
#include "UWBRealtimeTelemetryDTO.h"
#include "UWBScanSnapshotTelemetryDTO.h"
#include "UWBSnapshotTelemetryDTO.h"
#include "ScanConfigDTO.h"

namespace tag
{
  class MQTTManager : public common::MQTTManager
  {
  public:
    static MQTTManager &init(Logger &logger, const MacAddress &mac);

    void begin() override;

    void publishScanSnapshotTelemetry(const ScanSnapshotTelemetryDTO &payload);
    void publishUWBRealtimeTelemetry(const UWBRealtimeTelemetryDTO &payload);
    void publishUWBSnapshotTelemetry(const UWBSnapshotTelemetryDTO &payload);
    void publishUWBScanSnapshotTelemetry(const UWBScanSnapshotTelemetryDTO &payload);

    void setScanConfigCallback(std::function<void(const ScanConfigDTO &)> callback);
    void setScanCmdCallback(std::function<void()> callback);

  private:
    std::function<void(const ScanConfigDTO &)> scanConfigCallback;
    std::function<void()> scanCmdCallback;

    void subscribeToTopics() override;
    void receiveCallback(const Text &topic, const Text &payload) override;

    void processScanConfig(const Text &rawJson);
    void processScanCmd();

    MQTTManager() = delete;
    MQTTManager(Logger &logger, const MacAddress &mac);
  };
}