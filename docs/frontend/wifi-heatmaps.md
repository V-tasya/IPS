# Wi-Fi Heatmap Algorithms

The dashboard derives both heatmaps from positioned Wi-Fi scans returned by
`GET /api/maps/{map_id}/wifi-scans`. The implementation is in
[`heatmap.ts`](../../frontend/src/lib/heatmap/heatmap.ts),
[`heatmap-samples.ts`](../../frontend/src/lib/heatmap/heatmap-samples.ts) and
[`channels.ts`](../../frontend/src/lib/wifi/channels.ts).

Each scan is a sample point on the map with one RSSI reading per Wi-Fi network. When a scan contains
multiple readings for the same network, the backend returns their median RSSI. The dashboard maps
meter coordinates to floor-plan image coordinates before drawing the heatmap.

## Network heatmap

The Network heatmap shows an estimated RSSI field for one selected access point. With **Merge same
SSID** enabled, access points with the same non-hidden SSID are combined. For each scan, the
strongest reading from those access points is used. Scans that did not hear a selected network are
excluded: a missing reading is not treated as zero signal.

At each point `p` on the map, the dashboard estimates RSSI from the sample points `i` using
inverse-distance-squared weighting:

```text
d_i^2 = (x_i - x)^2 + (y_i - y)^2
estimated_RSSI(p) = sum(RSSI_i / d_i^2) / sum(1 / d_i^2)
```

If a sample is less than one squared image-world unit away (`d_i^2 < 1`), its measured RSSI is
returned directly instead of interpolating. Interpolation is performed at the centers of an
8-pixel grid. The resulting values are drawn as smoothed contours at `-85` through `-35 dBm` in
5 dB steps; the color scale is clamped to `-90` through `-30 dBm`.

The heatmap has a configurable reach in meters (3 m by default, adjustable from 1 to 15 m). The
distance is converted to image-world units using the map's width and scale. Areas farther than this
reach from every scan are clipped from the drawing, and the cursor reports no value there.

## Channel heatmap

For each channel from 1 to 13, every scan contributes the signals it measured on that channel and
nearby channels. The model assumes 20 MHz-wide channels whose center frequencies are 5 MHz apart.
The overlap multiplier by channel distance is:

| Channel distance | Overlap multiplier |
| ---: | ---: |
| 0 | `1.00` |
| 1 | `0.75` |
| 2 | `0.50` |
| 3 | `0.25` |
| 4 or more | `0` (ignored) |

For overlap multiplier `a`, an access point reading `r` in dBm contributes:

```text
adjusted_dBm = r + 10 * log10(a)
```

Contributions within a scan are summed as power, not by adding dBm values:

```text
scan_dBm = 10 * log10(sum(10^(adjusted_dBm / 10)))
```

The result is clamped to `-90` through `-30 dBm`. A scan with no contributing networks is assigned
the `-90 dBm` floor. The channel ranking is the arithmetic mean of these per-scan dBm values; the
channel with the lowest mean is marked as the quietest. The network count in the ranking counts
access points assigned to that exact channel.

## How to interpret the results

These are visualization and comparison estimates, not a calibrated radio propagation or airtime
model:

- RSSI describes received signal strength, not how much or how often an access point transmits.
- The channel model uses a simplified overlap table. It does not model actual spectral masks,
  channel width settings, traffic, walls or antenna characteristics.
- Channel ranking gives each scan equal weight, regardless of where scans were taken. A scan with
  no contributing network is treated as the `-90 dBm` floor, which can lower a channel's average.
- The network heatmap interpolates dBm values geometrically; it does not model signal propagation
  through the building. Areas outside scan reach have no data, rather than an inferred weak signal.

The Channel heatmap reverses the visual scale so stronger estimated activity appears as the busier
end. The Network heatmap and Channel heatmap are displayed one at a time.
