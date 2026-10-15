#pragma once
#include "common/include/mqtt/MQTTManager.h"
#include "ScanSnapshotTelemetryDTO.h"
#include "UWBRealtimeTelemetryDTO.h"
#include "UWBScanSnapshotTelemetryDTO.h"
#include "UWBSnapshotTelemetryDTO.h"

namespace tag
{

  class MQTTManager : public common::MQTTManager
  {
  public:
    static MQTTManager &init(Logger &logger, const MacAddress &mac);

    void publishScanSnapshotTelemetry(const ScanSnapshotTelemetryDTO &payload);
    void publishUWBRealtimeTelemetry(const UWBRealtimeTelemetryDTO &payload);
    void publishUWBSnapshotTelemetry(const UWBSnapshotTelemetryDTO &payload);
    void publishUWBScanSnapshotTelemetry(const UWBScanSnapshotTelemetryDTO &payload);

  private:
    MQTTManager() = delete;
    MQTTManager(Logger &logger, const MacAddress &mac);
  };
}