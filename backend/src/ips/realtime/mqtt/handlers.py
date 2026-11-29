from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.models import DeviceType
from ips.domains.devices.service import DeviceService
from ips.domains.positioning.schemas import ScanMeasurementItem, UwbRanging
from ips.domains.positioning.service import PositioningService
from ips.domains.telemetry.schemas import DeviceStatus
from ips.domains.telemetry.service import TelemetryService
from ips.domains.wifi_networks.schemas import WifiScanMeasurement
from ips.domains.wifi_networks.service import WifiNetworkService
from ips.realtime.mqtt.publisher import MqttPublisher
from ips.realtime.mqtt.schemas import (
  ScanSnapshotTelemetry,
  ServiceTelemetry,
  UwbRealtimeTelemetry,
  UwbScanSnapshotTelemetry,
  UwbSnapshotTelemetry,
)
from ips.realtime.mqtt.topics import TopicKind
from ips.realtime.ws.hub import WebSocketHub

log = structlog.get_logger(__name__)

# 2023-11-14. A device without a synced clock reports milliseconds since boot, or 0 when it shuts
# down, which would sort its newest state into 1970.
MIN_DEVICE_TS_MS = 1_700_000_000_000
MAX_CLOCK_AHEAD = timedelta(minutes=5)


@dataclass(frozen=True)
class MessageContext:
  session: AsyncSession
  hub: WebSocketHub
  publisher: MqttPublisher
  # The payload's `ts`, or the time the backend received it when `ts` is not a real time.
  reported_at: datetime


def resolve_reported_at(ts: int, received_at: datetime, topic: str) -> datetime:
  reported_at = datetime.fromtimestamp(ts / 1000, tz=UTC)
  if ts < MIN_DEVICE_TS_MS or reported_at > received_at + MAX_CLOCK_AHEAD:
    log.info("telemetry_ts_replaced", topic=topic, ts=ts)
    return received_at
  return reported_at


async def handle_service(ctx: MessageContext, mac: str, message: ServiceTelemetry) -> None:
  device = await DeviceService(ctx.session).get_or_create_by_mac(mac, DeviceType(message.type))
  await TelemetryService(ctx.session, ctx.hub).record_service_message(
    device.id,
    reported_at=ctx.reported_at,
    status=DeviceStatus(message.st),
    battery_level=message.bat,
  )


async def handle_uwb(ctx: MessageContext, mac: str, message: UwbSnapshotTelemetry) -> None:
  await PositioningService(ctx.session, ctx.hub).record_uwb_ranging(
    mac=mac,
    reported_at=ctx.reported_at,
    measurements=[
      UwbRanging(
        anchor_mac=anchor.mac,
        measured_at=ctx.reported_at + timedelta(milliseconds=block.dt),
        distance_m=anchor.dist,
        rssi_dbm=anchor.rssi,
        fpp_dbm=anchor.fpp,
      )
      for block in message.uwb
      for anchor in block.anc
    ],
  )


async def handle_uwb_scan(ctx: MessageContext, mac: str, message: UwbScanSnapshotTelemetry) -> None:
  await PositioningService(ctx.session, ctx.hub).record_uwb_scans(
    mac=mac,
    base_ts=ctx.reported_at,
    uwb_measurements=[
      UwbRanging(
        anchor_mac=anchor.mac,
        measured_at=ctx.reported_at + timedelta(milliseconds=block.dt),
        distance_m=anchor.dist,
        rssi_dbm=anchor.rssi,
        fpp_dbm=anchor.fpp,
      )
      for block in message.uwb
      for anchor in block.anc
    ],
    scan_measurements=[
      ScanMeasurementItem(
        dt=scan_group.dt,
        scan_type=scan_group.type,
        net_mac=item.mac,
        ssid=item.ssid,
        channel=item.channel,
        rssi_dbm=item.rssi,
      )
      for scan_group in message.scans
      for item in scan_group.net
    ],
  )


async def handle_scan(ctx: MessageContext, mac: str, message: ScanSnapshotTelemetry) -> None:
  await WifiNetworkService(ctx.session, ctx.hub).record_scans_telemetry(
    mac=mac,
    scans=[
      WifiScanMeasurement(
        mac=item.mac,
        ssid=item.ssid,
        channel=item.channel,
        measured_at=ctx.reported_at,
        rssi_dbm=item.rssi,
      )
      for item in message.scans
    ],
  )


async def handle_uwb_realtime(ctx: MessageContext, mac: str, message: UwbRealtimeTelemetry) -> None:
  await PositioningService(ctx.session, ctx.hub).record_uwb_realtime(
    mac=mac,
    reported_at=ctx.reported_at,
    measurements=[
      UwbRanging(
        anchor_mac=anchor.mac,
        measured_at=ctx.reported_at,
        distance_m=anchor.dist,
        rssi_dbm=anchor.rssi,
        fpp_dbm=anchor.fpp,
      )
      for anchor in message.anc
    ],
  )


HANDLERS = {
  TopicKind.SERVICE: (ServiceTelemetry, handle_service),
  TopicKind.UWB: (UwbSnapshotTelemetry, handle_uwb),
  TopicKind.UWB_SCAN: (UwbScanSnapshotTelemetry, handle_uwb_scan),
  TopicKind.SCAN: (ScanSnapshotTelemetry, handle_scan),
  TopicKind.UWB_REALTIME: (UwbRealtimeTelemetry, handle_uwb_realtime),
}
