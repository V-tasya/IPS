import math
from datetime import UTC, datetime, timedelta

import pytest

from ips.domains.positioning.kalman import KalmanFilter2D
from ips.domains.positioning.trilateration import (
  MapBounds,
  Position2D,
  RangeMeasurement,
  horizontal_distance,
  ranging_weight,
  trilaterate,
)

ANCHOR_POSITIONS = {
  "A": Position2D(0.0, 0.0),
  "B": Position2D(10.0, 0.0),
  "C": Position2D(0.0, 10.0),
  "D": Position2D(10.0, 10.0),
}
MAP_BOUNDS = MapBounds(width_m=10.0, height_m=10.0)


def test_trilaterate_returns_position_for_three_anchors() -> None:
  measurements = [
    RangeMeasurement("A", 5.0),
    RangeMeasurement("B", math.sqrt(65)),
    RangeMeasurement("C", math.sqrt(45)),
  ]

  result = trilaterate(ANCHOR_POSITIONS, measurements, MAP_BOUNDS)

  assert result is not None
  assert (result.x_m, result.y_m) == pytest.approx((3.0, 4.0))


def test_trilaterate_refines_position_with_noisy_measurements() -> None:
  measurements = [
    RangeMeasurement("A", 5.0),
    RangeMeasurement("B", math.sqrt(65) + 0.05),
    RangeMeasurement("C", math.sqrt(45) - 0.03),
    RangeMeasurement("D", math.sqrt(85) + 0.04),
  ]

  result = trilaterate(ANCHOR_POSITIONS, measurements, MAP_BOUNDS)

  assert result is not None
  assert (result.x_m, result.y_m) == pytest.approx((3.0, 4.0), abs=0.1)


def test_trilaterate_returns_none_when_fewer_than_three_known_anchors() -> None:
  measurements = [
    RangeMeasurement("A", 5.0),
    RangeMeasurement("B", math.sqrt(65)),
    RangeMeasurement("unknown", 4.0),
  ]

  assert trilaterate(ANCHOR_POSITIONS, measurements, MAP_BOUNDS) is None


def test_trilaterate_returns_none_for_collinear_anchors() -> None:
  anchors = {
    "A": Position2D(0.0, 0.0),
    "B": Position2D(10.0, 0.0),
    "C": Position2D(20.0, 0.0),
  }
  measurements = [
    RangeMeasurement("A", 3.0),
    RangeMeasurement("B", 7.0),
    RangeMeasurement("C", 17.0),
  ]

  assert (
    trilaterate(
      anchors,
      measurements,
      MapBounds(width_m=20.0, height_m=10.0),
    )
    is None
  )


def test_trilaterate_ignores_invalid_distances() -> None:
  measurements = [
    RangeMeasurement("A", 5.0),
    RangeMeasurement("B", -1.0),
    RangeMeasurement("C", math.inf),
    RangeMeasurement("D", 1.0),
  ]

  assert trilaterate(ANCHOR_POSITIONS, measurements, MAP_BOUNDS) is None


def test_trilaterate_keeps_position_within_map_bounds() -> None:
  measurements = [
    RangeMeasurement("A", math.hypot(12.0, 4.0)),
    RangeMeasurement("B", math.hypot(2.0, 4.0)),
    RangeMeasurement("C", math.hypot(12.0, 6.0)),
    RangeMeasurement("D", math.hypot(2.0, 6.0)),
  ]

  result = trilaterate(ANCHOR_POSITIONS, measurements, MAP_BOUNDS)

  assert result is not None
  assert result.x_m == pytest.approx(10.0)
  assert 0.0 <= result.y_m <= 10.0


@pytest.mark.parametrize(
  "width_m,height_m",
  [(0.0, 10.0), (10.0, -1.0), (math.inf, 10.0)],
)
def test_map_bounds_reject_invalid_dimensions(width_m: float, height_m: float) -> None:
  with pytest.raises(ValueError, match="Map"):
    MapBounds(width_m=width_m, height_m=height_m)


def test_trilaterate_rejects_unreasonably_large_residual() -> None:
  measurements = [
    RangeMeasurement("A", 5.0),
    RangeMeasurement("B", 5.0),
    RangeMeasurement("C", 5.0),
  ]

  assert (
    trilaterate(
      ANCHOR_POSITIONS,
      measurements,
      MAP_BOUNDS,
    )
    is None
  )


def test_kalman_filter_accepts_first_position() -> None:
  now = datetime.now(UTC)
  filter_ = KalmanFilter2D()

  result = filter_.update(
    Position2D(x_m=3.0, y_m=4.0),
    now,
    MAP_BOUNDS,
  )

  assert (result.x_m, result.y_m) == pytest.approx((3.0, 4.0))


def test_kalman_filter_smooths_position_update() -> None:
  now = datetime.now(UTC)
  filter_ = KalmanFilter2D(process_noise=0.01, measurement_noise=0.1)
  filter_.update(Position2D(x_m=3.0, y_m=4.0), now, MAP_BOUNDS)

  result = filter_.update(
    Position2D(x_m=4.0, y_m=5.0),
    now + timedelta(seconds=1),
    MAP_BOUNDS,
  )

  assert (result.x_m, result.y_m) != pytest.approx((4.0, 5.0))
  assert 3.0 < result.x_m < 4.0
  assert 4.0 < result.y_m < 5.0


def test_kalman_filter_keeps_position_in_map_bounds() -> None:
  now = datetime.now(UTC)
  filter_ = KalmanFilter2D()

  result = filter_.update(
    Position2D(x_m=-5.0, y_m=15.0),
    now,
    MAP_BOUNDS,
  )

  assert result.x_m == 0.0
  assert result.y_m == 10.0


def test_horizontal_distance_removes_the_height_difference() -> None:
  assert horizontal_distance(5.0, 3.0) == pytest.approx(4.0)
  assert horizontal_distance(3.0, 3.0) == 0.0
  assert horizontal_distance(1.0, 1.5) is None


def test_trilaterate_with_anchors_above_the_tag() -> None:
  height_difference = 1.5
  target = (3.0, 4.0)
  measurements = []
  for name, anchor in ANCHOR_POSITIONS.items():
    distance = horizontal_distance(
      math.hypot(math.hypot(target[0] - anchor.x_m, target[1] - anchor.y_m), height_difference),
      height_difference,
    )
    assert distance is not None
    measurements.append(RangeMeasurement(name, distance))

  result = trilaterate(ANCHOR_POSITIONS, measurements, MAP_BOUNDS)

  assert result is not None
  assert (result.x_m, result.y_m) == pytest.approx(target)


def test_ranging_weight_distrusts_a_weak_first_path() -> None:
  assert ranging_weight(-80.0, -82.0, 6.0, 0.3) == 1.0
  assert ranging_weight(-80.0, -90.0, 6.0, 0.3) == 0.3


def test_trilaterate_leans_on_trusted_anchors() -> None:
  # D reads 2 m long, as a blocked direct path would.
  exact = {
    "A": 5.0,
    "B": math.sqrt(65),
    "C": math.sqrt(45),
    "D": math.sqrt(85) + 2.0,
  }

  def solve(d_weight: float):
    measurements = [
      RangeMeasurement(name, distance, d_weight if name == "D" else 1.0)
      for name, distance in exact.items()
    ]
    result = trilaterate(ANCHOR_POSITIONS, measurements, MAP_BOUNDS, max_residual_m=5.0)
    assert result is not None
    return math.hypot(result.x_m - 3.0, result.y_m - 4.0)

  assert solve(0.1) < solve(1.0)
