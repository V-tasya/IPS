import math

import pytest

from ips.positioning.trilateration import TrilaterationSolver

ANCHOR_POSITIONS = {
  "A": (0.0, 0.0),
  "B": (10.0, 0.0),
  "C": (0.0, 10.0),
  "D": (10.0, 10.0),
}


def test_solve_returns_position_for_three_anchors() -> None:
  solver = TrilaterationSolver(ANCHOR_POSITIONS, width_m=10.0, height_m=10.0)
  measurements = {
    "A": 5.0,
    "B": math.sqrt(65),
    "C": math.sqrt(45),
  }

  result = solver.solve(measurements)

  assert result == pytest.approx((3.0, 4.0))


def test_solve_refines_position_with_noisy_measurements() -> None:
  solver = TrilaterationSolver(ANCHOR_POSITIONS, width_m=10.0, height_m=10.0)
  measurements = {
    "A": 5.0,
    "B": math.sqrt(65) + 0.05,
    "C": math.sqrt(45) - 0.03,
    "D": math.sqrt(85) + 0.04,
  }

  result = solver.solve(measurements)

  assert result == pytest.approx((3.0, 4.0), abs=0.1)


def test_solve_returns_none_when_fewer_than_three_known_anchors() -> None:
  solver = TrilaterationSolver(ANCHOR_POSITIONS, width_m=10.0, height_m=10.0)

  assert solver.solve({"A": 5.0, "B": math.sqrt(65), "unknown": 4.0}) is None


def test_solve_returns_none_for_collinear_anchors() -> None:
  solver = TrilaterationSolver(
    {
      "A": (0.0, 0.0),
      "B": (10.0, 0.0),
      "C": (20.0, 0.0),
    },
    width_m=20.0,
    height_m=10.0,
  )

  assert solver.solve({"A": 3.0, "B": 7.0, "C": 17.0}) is None


def test_solve_ignores_invalid_distances() -> None:
  solver = TrilaterationSolver(ANCHOR_POSITIONS, width_m=10.0, height_m=10.0)

  assert solver.solve({"A": 5.0, "B": -1.0, "C": math.inf, "D": 1.0}) is None


def test_solve_keeps_position_within_map_bounds() -> None:
  solver = TrilaterationSolver(ANCHOR_POSITIONS, width_m=10.0, height_m=10.0)
  measurements = {
    "A": math.hypot(12.0, 4.0),
    "B": math.hypot(2.0, 4.0),
    "C": math.hypot(12.0, 6.0),
    "D": math.hypot(2.0, 6.0),
  }

  result = solver.solve(measurements)

  assert result is not None
  assert result[0] == pytest.approx(10.0)
  assert 0.0 <= result[1] <= 10.0


@pytest.mark.parametrize("width_m,height_m", [(0.0, 10.0), (10.0, -1.0), (math.inf, 10.0)])
def test_solver_rejects_invalid_map_dimensions(width_m: float, height_m: float) -> None:
  with pytest.raises(ValueError, match="Map"):
    TrilaterationSolver(ANCHOR_POSITIONS, width_m=width_m, height_m=height_m)
