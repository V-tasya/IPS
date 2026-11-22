from datetime import datetime
from uuid import UUID

import numpy as np

from ips.domains.positioning.trilateration import MapBounds, Position2D

DEFAULT_KALMAN_Q = 0.01
DEFAULT_KALMAN_R = 0.1


class KalmanFilter2D:
  def __init__(
    self,
    process_noise: float = DEFAULT_KALMAN_Q,
    measurement_noise: float = DEFAULT_KALMAN_R,
  ):
    self.process_noise = process_noise
    self.measurement_noise = measurement_noise
    self.state: np.ndarray | None = None
    self.covariance: np.ndarray | None = None
    self.measured_at: datetime | None = None

  def update(
    self,
    position: Position2D,
    measured_at: datetime,
    bounds: MapBounds,
  ) -> Position2D:
    measurement = np.array([position.x_m, position.y_m], dtype=np.float64)

    if self.state is None:
      filtered_x = float(np.clip(position.x_m, 0.0, bounds.width_m))
      filtered_y = float(np.clip(position.y_m, 0.0, bounds.height_m))
      self.state = np.array([filtered_x, filtered_y, 0.0, 0.0], dtype=np.float64)
      self.covariance = np.eye(4, dtype=np.float64) * self.measurement_noise
      self.measured_at = measured_at
      return Position2D(x_m=filtered_x, y_m=filtered_y)

    dt = (measured_at - self.measured_at).total_seconds() if self.measured_at is not None else 0.0
    if not np.isfinite(dt) or dt <= 0:
      dt = 0.0

    transition = np.array(
      [
        [1.0, 0.0, dt, 0.0],
        [0.0, 1.0, 0.0, dt],
        [0.0, 0.0, 1.0, 0.0],
        [0.0, 0.0, 0.0, 1.0],
      ],
      dtype=np.float64,
    )
    observation = np.array(
      [
        [1.0, 0.0, 0.0, 0.0],
        [0.0, 1.0, 0.0, 0.0],
      ],
      dtype=np.float64,
    )

    dt2 = dt * dt
    dt3 = dt2 * dt
    dt4 = dt2 * dt2
    process = self.process_noise * np.array(
      [
        [dt4 / 4.0, 0.0, dt3 / 2.0, 0.0],
        [0.0, dt4 / 4.0, 0.0, dt3 / 2.0],
        [dt3 / 2.0, 0.0, dt2, 0.0],
        [0.0, dt3 / 2.0, 0.0, dt2],
      ],
      dtype=np.float64,
    )

    if self.covariance is None:
      self.covariance = np.eye(4, dtype=np.float64) * self.measurement_noise
    if self.state is None:
      raise RuntimeError("Kalman state must be initialized before update.")
    covariance = self.covariance
    state = self.state
    predicted_state = transition @ state
    predicted_covariance = transition @ covariance @ transition.T + process

    measurement_covariance = observation @ predicted_covariance @ observation.T
    measurement_covariance += np.eye(2, dtype=np.float64) * self.measurement_noise
    gain = predicted_covariance @ observation.T @ np.linalg.inv(measurement_covariance)

    self.state = predicted_state + gain @ (measurement - observation @ predicted_state)
    covariance = np.eye(4, dtype=np.float64) - gain @ observation
    self.covariance = covariance @ predicted_covariance @ covariance.T
    self.covariance += gain @ (np.eye(2, dtype=np.float64) * self.measurement_noise) @ gain.T
    self.measured_at = measured_at

    filtered_x = float(np.clip(self.state[0], 0.0, bounds.width_m))
    filtered_y = float(np.clip(self.state[1], 0.0, bounds.height_m))
    self.state[0] = filtered_x
    self.state[1] = filtered_y
    return Position2D(x_m=filtered_x, y_m=filtered_y)


class KalmanFilterRegistry:
  def __init__(self) -> None:
    self.filters: dict[tuple[UUID, UUID, UUID | None], KalmanFilter2D] = {}

  def update(
    self,
    tag_device_id: UUID,
    map_id: UUID,
    position: Position2D,
    measured_at: datetime,
    bounds: MapBounds,
    process_noise: float = DEFAULT_KALMAN_Q,
    measurement_noise: float = DEFAULT_KALMAN_R,
    reset_after_seconds: float = 5.0,
    positioning_config_id: UUID | None = None,
  ) -> Position2D:
    key = (tag_device_id, map_id, positioning_config_id)
    filter_ = self.filters.get(key)
    if filter_ is None or (
      filter_.process_noise != process_noise
      or filter_.measurement_noise != measurement_noise
    ):
      filter_ = KalmanFilter2D(process_noise, measurement_noise)
      self.filters[key] = filter_
    if (
      filter_.measured_at is not None
      and (measured_at - filter_.measured_at).total_seconds() > reset_after_seconds
    ):
      filter_ = KalmanFilter2D(process_noise, measurement_noise)
      self.filters[key] = filter_
    return filter_.update(position, measured_at, bounds)
