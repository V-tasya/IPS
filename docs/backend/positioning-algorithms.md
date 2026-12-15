# Backend Positioning Algorithms

This document describes how the backend turns UWB ranges into saved tag positions. The
implementation is in
[`trilateration.py`](../../backend/src/ips/domains/positioning/trilateration.py),
[`kalman.py`](../../backend/src/ips/domains/positioning/kalman.py) and
[`service.py`](../../backend/src/ips/domains/positioning/service.py).

## Coordinates and inputs

Position coordinates are in meters from the top-left corner of a floor plan. The map bounds are
derived from its image dimensions and scale:

```text
width_m  = image_width_px  * meters_per_pixel
height_m = image_height_px * meters_per_pixel
```

The backend uses ranges from a tag's latest UWB measurement timestamp in each telemetry message.
An anchor contributes only when it is a known anchor with a placement on a map. If anchors are
placed on multiple maps, the tag's pinned map is preferred when it has ranged anchors; otherwise,
the map with the most ranged anchors is selected. A map without a valid scale cannot produce a
position.

## 1. Prepare horizontal ranges

The UWB range is three-dimensional, while the position is calculated on the floor plane. Let `d` be
the measured range and `delta_z` the difference between anchor and tag heights. The horizontal
range is:

```text
d_xy = sqrt(d^2 - delta_z^2)
```

If `d < abs(delta_z)`, that measurement is discarded because it cannot span the known height
difference. Heights default to zero.

The backend also discards invalid ranges and ranges greater than 1.25 times the map diagonal before
solving. A likely non-line-of-sight (NLOS) measurement is given less influence. If total received
power exceeds first-path power (FPP) by more than `nlos_threshold_db`, its weight is `nlos_weight`;
otherwise its weight is `1`.

## 2. Bounded weighted least-squares trilateration

For anchor `i` at `(x_i, y_i)`, horizontal range `d_i` and weight `w_i`, the residual at candidate
position `(x, y)` is:

```text
r_i(x, y) = (sqrt((x - x_i)^2 + (y - y_i)^2) - d_i) * sqrt(w_i)
```

The solver minimizes the sum of squared residuals. The square root means each range's contribution
to the objective is scaled by `w_i`. It uses SciPy's bounded nonlinear least-squares solver, with
the initial point at the mean anchor position, clipped to the map. Candidate coordinates are
constrained to `0 <= x <= width_m` and `0 <= y <= height_m`.

A position is not returned when:

- Fewer than three valid placed anchors remain.
- The anchor coordinates do not span two dimensions (for example, they are collinear).
- Optimization fails or its Jacobian does not have rank two.
- The largest absolute **weighted** residual exceeds `max_trilateration_residual_m`.

For example, anchors at `(0, 0)`, `(10, 0)` and `(0, 10)` with ranges `5`, `sqrt(65)` and
`sqrt(45)` produce `(3, 4)` meters.

## 3. Smooth positions with a constant-velocity Kalman filter

Each tag, map and positioning configuration has its own filter. The state is:

```text
state = [x, y, vx, vy]^T
```

The transition model assumes constant velocity over the elapsed time `dt` (seconds):

```text
F = [[1, 0, dt,  0 ],
     [0, 1,  0, dt ],
     [0, 0,  1,  0 ],
     [0, 0,  0,  1 ]]
```

Only position is measured:

```text
H = [[1, 0, 0, 0],
     [0, 1, 0, 0]]
R = kalman_r * I_2
```

The process covariance uses a white-acceleration model:

```text
Q = kalman_q * [[dt^4/4,       0, dt^3/2,       0],
                [      0, dt^4/4,       0, dt^3/2],
                [dt^3/2,       0,    dt^2,       0],
                [      0, dt^3/2,       0,    dt^2]]
```

For a measured trilateration position `z`, the predict and correct steps are:

```text
x^- = F * x
P^- = F * P * F^T + Q
K   = P^- * H^T * (H * P^- * H^T + R)^-1
x   = x^- + K * (z - H * x^-)
P   = (I - K * H) * P^- * (I - K * H)^T + K * R * K^T
```

The covariance update uses the numerically stable Joseph form. The first accepted position
initializes `(x, y)` and zero velocity, with covariance `kalman_r * I_4`; it is not smoothed
against a previous position. The resulting `x` and `y` are clipped to the map bounds.

The filter is reinitialized if `kalman_q` or `kalman_r` changes, or if the gap between accepted
positions is greater than `kalman_reset_seconds`. A non-positive or non-finite time delta is treated
as zero.

## Configuration

The backend reads parameters from the first positioning configuration returned for the map. Missing
or invalid values use these defaults:

| Parameter | Default | Effect |
| --- | ---: | --- |
| `kalman_q` | `0.01` | Process-noise scale; larger values allow faster movement of the filtered estimate. |
| `kalman_r` | `0.1` | Measurement-noise scale; larger values smooth more strongly. Must be greater than zero. |
| `kalman_reset_seconds` | `5` | Reinitialize after a longer gap between accepted positions. |
| `max_trilateration_residual_m` | `2.0` | Reject a solution whose largest absolute weighted residual exceeds this value. |
| `nlos_threshold_db` | `6` | RSSI-to-FPP difference above which a range is treated as likely NLOS. |
| `nlos_weight` | `0.3` | Weight for likely NLOS ranges; must be positive and is capped at `1`. |

`kalman_q`, `kalman_reset_seconds`, `max_trilateration_residual_m` and `nlos_threshold_db` must be
finite and non-negative. `kalman_r` and `nlos_weight` must be finite and positive. Invalid values
fall back to the defaults.

## Persistence and limitations

Accepted positions are saved with their telemetry message, map and positioning configuration.
Realtime UWB positions are also published to the map's WebSocket topic. Measurements with no
acceptable solution remain telemetry/ranging data; they do not produce a tag position.

The result depends on accurate map scale, anchor placements and UWB ranges. The NLOS test is a
heuristic based on RSSI and first-path power, not a radio propagation model. Trilateration uses
ordinary weighted least squares and does not apply a robust loss function, while the Kalman filter
assumes constant velocity. Its noise parameters are tunable smoothing values, not automatically
calibrated sensor statistics.
