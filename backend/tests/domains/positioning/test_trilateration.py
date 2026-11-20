import math

import pytest

from ips.domains.positioning.trilateration import (
  MapBounds,
  Position2D,
  RangeMeasurement,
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
