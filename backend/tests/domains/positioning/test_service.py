import math
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock
from uuid import UUID, uuid4

import pytest

from ips.domains.maps.models import Map, PositioningConfig
from ips.domains.maps.repository import MapRepository, PositioningConfigRepository
from ips.domains.positioning.models import TagPosition
from ips.domains.positioning.repository import PositioningRepository
from ips.domains.positioning.schemas import UwbRanging
from ips.domains.positioning.service import (
  PositioningService,
  measured_map,
  median_wifi_readings,
)
from ips.domains.positioning.trilateration import Position2D
from ips.domains.telemetry.models import TelemetryMessage, TelemetryMessageType
from ips.domains.wifi_networks.models import WifiMeasurement


class StubMapRepository(MapRepository):
  def __init__(self, map_: Map) -> None:
    self.map = map_

  async def get(self, map_id):
    return self.map if self.map.id == map_id else None


class StubPositioningRepository(PositioningRepository):
  def __init__(self, now: datetime) -> None:
    self.now = now

  async def add_tag_position(self, position: TagPosition) -> None:
    position.id = uuid4()
    position.created_at = self.now
    position.updated_at = self.now


class StubPositioningConfigRepository(PositioningConfigRepository):
  async def list_for_map(self, map_id: UUID) -> Sequence[PositioningConfig]:
    _ = map_id
    return []


def test_median_wifi_readings_groups_samples_by_network() -> None:
  network_id = uuid4()
  other_network_id = uuid4()
  measured_at = datetime.now(UTC)
  measurements = [
    WifiMeasurement(
      telemetry_message_id=uuid4(),
      wifi_network_id=network_id,
      measured_at=measured_at,
      rssi_dbm=-60.0,
    ),
    WifiMeasurement(
      telemetry_message_id=uuid4(),
      wifi_network_id=network_id,
      measured_at=measured_at,
      rssi_dbm=-80.0,
    ),
    WifiMeasurement(
      telemetry_message_id=uuid4(),
      wifi_network_id=network_id,
      measured_at=measured_at,
      rssi_dbm=-62.0,
    ),
    WifiMeasurement(
      telemetry_message_id=uuid4(),
      wifi_network_id=other_network_id,
      measured_at=measured_at,
      rssi_dbm=-45.0,
    ),
  ]

  medians = {
    reading.wifi_network_id: reading.rssi_dbm
    for reading in median_wifi_readings((m.wifi_network_id, m.rssi_dbm) for m in measurements)
  }
  assert medians == pytest.approx({network_id: -62.0, other_network_id: -45.0})


@pytest.mark.asyncio
async def test_trilateration_uses_latest_uwb_measurement_group() -> None:
  now = datetime.now(UTC)
  tag_device_id = uuid4()
  map_id = uuid4()
  map_ = Map(
    id=map_id,
    name="test-map",
    meters_per_pixel=1.0,
    image_width_px=10,
    image_height_px=10,
    image=b"",
    image_media_type="image/png",
  )
  service = PositioningService(AsyncMock())
  service.maps = StubMapRepository(map_)
  service.positions = StubPositioningRepository(now)
  service.configs = StubPositioningConfigRepository(AsyncMock())
  measurements = [
    UwbRanging(
      anchor_mac="000000000001",
      measured_at=now,
      distance_m=math.sqrt(128),
      rssi_dbm=-60,
      fpp_dbm=-60,
    ),
    UwbRanging(
      anchor_mac="000000000002",
      measured_at=now,
      distance_m=math.sqrt(68),
      rssi_dbm=-60,
      fpp_dbm=-60,
    ),
    UwbRanging(
      anchor_mac="000000000003",
      measured_at=now,
      distance_m=math.sqrt(68),
      rssi_dbm=-60,
      fpp_dbm=-60,
    ),
    UwbRanging(
      anchor_mac="000000000001",
      measured_at=now + timedelta(seconds=1),
      distance_m=5,
      rssi_dbm=-60,
      fpp_dbm=-60,
    ),
    UwbRanging(
      anchor_mac="000000000002",
      measured_at=now + timedelta(seconds=1),
      distance_m=math.sqrt(65),
      rssi_dbm=-60,
      fpp_dbm=-60,
    ),
    UwbRanging(
      anchor_mac="000000000003",
      measured_at=now + timedelta(seconds=1),
      distance_m=math.sqrt(45),
      rssi_dbm=-60,
      fpp_dbm=-60,
    ),
  ]

  positions = await service._save_trilaterated_positions(
    message=TelemetryMessage(
      id=uuid4(),
      device_id=tag_device_id,
      type=TelemetryMessageType.UWB,
      reported_at=now,
    ),
    tag_device_id=tag_device_id,
    measurements=measurements,
    anchor_positions_by_map={
      map_id: {
        "000000000001": Position2D(0.0, 0.0),
        "000000000002": Position2D(10.0, 0.0),
        "000000000003": Position2D(0.0, 10.0),
      }
    },
  )

  assert len(positions) == 1
  assert positions[0].measured_at == now + timedelta(seconds=1)
  assert positions[0].positioning_config_id is None
  assert (positions[0].x_m, positions[0].y_m) == pytest.approx((3.0, 4.0))


@pytest.mark.asyncio
async def test_realtime_records_positions_for_websocket_publication(monkeypatch) -> None:
  service = PositioningService(AsyncMock())
  record_message = AsyncMock()
  monkeypatch.setattr(service, "_record_uwb_message", record_message)
  reported_at = datetime.now(UTC)

  await service.record_uwb_realtime("001122334455", reported_at, [])

  record_message.assert_awaited_once_with(
    mac="001122334455",
    reported_at=reported_at,
    measurements=[],
    message_type=TelemetryMessageType.UWB,
    publish_positions=True,
  )


@pytest.mark.asyncio
async def test_wifi_snapshot_records_positions_without_websocket_publication(monkeypatch) -> None:
  service = PositioningService(AsyncMock())
  record_message = AsyncMock()
  monkeypatch.setattr(service, "_record_uwb_message", record_message)
  base_ts = datetime.now(UTC)

  await service.record_uwb_scans("001122334455", base_ts, [], [])

  record_message.assert_awaited_once_with(
    mac="001122334455",
    reported_at=base_ts,
    measurements=[],
    message_type=TelemetryMessageType.UWB_WIFI,
    scan_measurements=[],
    publish_positions=False,
  )


def test_measured_map_prefers_the_tag_map_then_the_most_anchors() -> None:
  first_map, second_map = uuid4(), uuid4()
  position = Position2D(x_m=0, y_m=0)
  anchors = {
    first_map: {"a": position},
    second_map: {"b": position, "c": position},
  }

  assert measured_map(anchors, None) == second_map
  assert measured_map(anchors, uuid4()) == second_map
  assert measured_map(anchors, first_map) == first_map


@pytest.mark.asyncio
async def test_trilateration_ignores_distance_below_vertical_separation() -> None:
  now = datetime.now(UTC)
  tag_device_id = uuid4()
  map_id = uuid4()
  map_ = Map(
    id=map_id,
    name="test-map",
    meters_per_pixel=1.0,
    image_width_px=10,
    image_height_px=10,
    image=b"",
    image_media_type="image/png",
  )
  service = PositioningService(AsyncMock())
  service.maps = StubMapRepository(map_)
  service.positions = StubPositioningRepository(now)
  service.configs = StubPositioningConfigRepository(AsyncMock())
  # The first three anchors are 3 m up and the tag is 1 m up.
  floor_distances = {
    "000000000001": 5.0,
    "000000000002": math.sqrt(65),
    "000000000003": math.sqrt(45),
  }
  impossible_anchor_mac = "000000000004"
  measurements = [
    UwbRanging(
      anchor_mac=mac,
      measured_at=now,
      distance_m=math.hypot(distance, 2.0),
      rssi_dbm=-60,
      fpp_dbm=-60,
    )
    for mac, distance in floor_distances.items()
  ]
  # This anchor is 3 m above the tag, but reports a 2 m range.
  measurements.append(
    UwbRanging(
      anchor_mac=impossible_anchor_mac,
      measured_at=now,
      distance_m=2.0,
      rssi_dbm=-60,
      fpp_dbm=-60,
    )
  )

  positions = await service._save_trilaterated_positions(
    message=TelemetryMessage(
      id=uuid4(),
      device_id=tag_device_id,
      type=TelemetryMessageType.UWB,
      reported_at=now,
    ),
    tag_device_id=tag_device_id,
    measurements=measurements,
    anchor_positions_by_map={
      map_id: {
        "000000000001": Position2D(0.0, 0.0),
        "000000000002": Position2D(10.0, 0.0),
        "000000000003": Position2D(0.0, 10.0),
        impossible_anchor_mac: Position2D(10.0, 10.0),
      }
    },
    anchor_heights_by_map={
      map_id: {
        **dict.fromkeys(floor_distances, 3.0),
        impossible_anchor_mac: 4.0,
      }
    },
    tag_height_m=1.0,
  )

  assert len(positions) == 1
  assert (positions[0].x_m, positions[0].y_m) == pytest.approx((3.0, 4.0))
