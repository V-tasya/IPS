import datetime
from dataclasses import dataclass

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


@dataclass(frozen=True)
class MessageContext:
  session: AsyncSession
  hub: WebSocketHub
  publisher: MqttPublisher


def from_millis(ts: int):
  return datetime.datetime.fromtimestamp(ts / 1000, tz=datetime.UTC)


async def handle_service(ctx: MessageContext, mac: str, message: ServiceTelemetry) -> None:
  device = await DeviceService(ctx.session).get_or_create_by_mac(mac, DeviceType(message.type))
  await TelemetryService(ctx.session, ctx.hub).record_service_message(
    device.id,
    reported_at=from_millis(message.ts),
    status=DeviceStatus(message.st),
    battery_level=message.bat,
  )


async def handle_uwb(ctx: MessageContext, mac: str, message: UwbSnapshotTelemetry) -> None:
  await PositioningService(ctx.session, ctx.hub).record_uwb_ranging(
    mac=mac,
    reported_at=from_millis(message.ts),
    measurements=[
      UwbRanging(
        anchor_mac=anchor.mac,
        measured_at=from_millis(message.ts + block.dt),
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
    base_ts=from_millis(message.ts),
    uwb_measurements=[
      UwbRanging(
        anchor_mac=anchor.mac,
        measured_at=from_millis(message.ts + block.dt),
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
        measured_at=from_millis(message.ts),
        rssi_dbm=item.rssi,
      )
      for item in message.scans
    ],
  )


async def handle_uwb_realtime(ctx: MessageContext, mac: str, message: UwbRealtimeTelemetry) -> None:
  await PositioningService(ctx.session, ctx.hub).record_uwb_realtime(
    mac=mac,
    reported_at=from_millis(message.ts),
    measurements=[
      UwbRanging(
        anchor_mac=anchor.mac,
        measured_at=from_millis(message.ts),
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
