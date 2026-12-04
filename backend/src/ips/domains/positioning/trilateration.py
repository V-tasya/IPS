import math
from collections.abc import Mapping, Sequence
from dataclasses import dataclass

import numpy as np
import structlog
from scipy.optimize import least_squares

log = structlog.get_logger(__name__)


@dataclass(frozen=True)
class Position2D:
  x_m: float
  y_m: float


@dataclass(frozen=True)
class RangeMeasurement:
  anchor_mac: str
  distance_m: float
  # Relative trust in this distance, above 0 and up to 1.
  weight: float = 1.0


def horizontal_distance(distance_m: float, height_difference_m: float) -> float | None:
  """The distance projected on the floor plan, for an anchor and a tag at different heights."""
  if distance_m < abs(height_difference_m):
    return None
  return math.sqrt(distance_m**2 - height_difference_m**2)


def ranging_weight(
  rssi_dbm: float, fpp_dbm: float, nlos_threshold_db: float, nlos_weight: float
) -> float:
  # When the total power is well above the first path power, the direct path is likely blocked
  # and the distance reads long.
  return nlos_weight if rssi_dbm - fpp_dbm > nlos_threshold_db else 1.0


@dataclass(frozen=True)
class MapBounds:
  width_m: float
  height_m: float

  def __post_init__(self) -> None:
    if not math.isfinite(self.width_m) or self.width_m <= 0:
      raise ValueError("Map width must be a finite positive number.")
    if not math.isfinite(self.height_m) or self.height_m <= 0:
      raise ValueError("Map height must be a finite positive number.")


def trilaterate(
  anchor_positions: Mapping[str, Position2D],
  measurements: Sequence[RangeMeasurement],
  bounds: MapBounds,
  max_residual_m: float = 2.0,
) -> Position2D | None:
  valid_anchors: list[tuple[float, float]] = []
  valid_distances: list[float] = []
  valid_weights: list[float] = []

  for measurement in measurements:
    anchor_position = anchor_positions.get(measurement.anchor_mac)
    if anchor_position is None:
      log.debug("trilateration_anchor_not_found", anchor_mac=measurement.anchor_mac)
      continue

    if (
      not math.isfinite(anchor_position.x_m)
      or not math.isfinite(anchor_position.y_m)
      or not math.isfinite(measurement.distance_m)
      or measurement.distance_m < 0
      or not math.isfinite(measurement.weight)
      or measurement.weight <= 0
    ):
      log.debug("trilateration_invalid_measurement", anchor_mac=measurement.anchor_mac)
      continue

    valid_anchors.append((anchor_position.x_m, anchor_position.y_m))
    valid_distances.append(measurement.distance_m)
    valid_weights.append(measurement.weight)

  if len(valid_anchors) < 3:
    log.debug("trilateration_not_enough_anchors", valid_anchor_count=len(valid_anchors))
    return None

  anchor_array = np.asarray(valid_anchors, dtype=np.float64)
  distance_array = np.asarray(valid_distances, dtype=np.float64)
  weight_scale = np.sqrt(np.asarray(valid_weights, dtype=np.float64))

  if np.linalg.matrix_rank(anchor_array - anchor_array[0]) < 2:
    log.debug("trilateration_anchors_do_not_span_2d")
    return None

  def residuals(position: np.ndarray) -> np.ndarray:
    return (np.linalg.norm(anchor_array - position, axis=1) - distance_array) * weight_scale

  lower_bounds = np.array([0.0, 0.0])
  upper_bounds = np.array([bounds.width_m, bounds.height_m])
  initial_position = np.clip(np.mean(anchor_array, axis=0), lower_bounds, upper_bounds)
  result = least_squares(
    residuals,
    x0=initial_position,
    bounds=(lower_bounds, upper_bounds),
  )
  if not result.success or np.linalg.matrix_rank(result.jac) < 2:
    log.warning("trilateration_optimization_failed", reason=result.message)
    return None

  # Weighted, so a distrusted anchor may miss by more before the position is rejected.
  residuals_m = np.abs(result.fun)
  if float(np.max(residuals_m)) > max_residual_m:
    log.warning(
      "trilateration_measurement_residual_too_large",
      max_residual_m=float(np.max(residuals_m)),
    )
    return None

  return Position2D(x_m=float(result.x[0]), y_m=float(result.x[1]))
