import logging
import math
from collections.abc import Mapping

import numpy as np
from scipy.optimize import least_squares

logger = logging.getLogger(__name__)

class TrilaterationSolver:
  def __init__(
    self,
    anchor_positions: Mapping[str, tuple[float, float]],
    width_m: float,
    height_m: float,
  ) -> None:
    if not math.isfinite(width_m) or width_m <= 0:
      raise ValueError("Map width must be a finite positive number.")
    if not math.isfinite(height_m) or height_m <= 0:
      raise ValueError("Map height must be a finite positive number.")

    self.anchor_positions = anchor_positions
    self.width_m = width_m
    self.height_m = height_m

  def solve(self, measurements: Mapping[str, float]) -> tuple[float, float] | None:
    valid_anchors: list[tuple[float, float]] = []
    valid_distances: list[float] = []

    for mac, distance in measurements.items():
      anchor_position = self.anchor_positions.get(mac)
      if anchor_position is None:
        logger.warning("Anchor %s not found in anchor positions.", mac)
        continue

      x_anchor, y_anchor = anchor_position
      if (
        not math.isfinite(x_anchor)
        or not math.isfinite(y_anchor)
        or not math.isfinite(distance)
        or distance < 0
      ):
        logger.warning("Ignoring invalid position or distance for anchor %s.", mac)
        continue

      valid_anchors.append(anchor_position)
      valid_distances.append(distance)

    if len(valid_anchors) < 3:
      logger.warning("Not enough valid anchors for trilateration.")
      return None

    anchor_array = np.asarray(valid_anchors, dtype=np.float64)
    distance_array = np.asarray(valid_distances, dtype=np.float64)
    
    if np.linalg.matrix_rank(anchor_array - anchor_array[0]) < 2:
      logger.warning("Valid anchor positions do not provide a unique 2D solution.")
      return None

    def residuals(position: np.ndarray) -> np.ndarray:
      return np.linalg.norm(anchor_array - position, axis=1) - distance_array

    lower_bounds = np.array([0.0, 0.0])
    upper_bounds = np.array([self.width_m, self.height_m])
    initial_position = np.clip(np.mean(anchor_array, axis=0), lower_bounds, upper_bounds)
    result = least_squares(
      residuals,
      x0=initial_position,
      bounds=(lower_bounds, upper_bounds),
    )
    if not result.success or np.linalg.matrix_rank(result.jac) < 2:
      logger.warning("Trilateration optimization failed: %s", result.message)
      return None

    return float(result.x[0]), float(result.x[1])
