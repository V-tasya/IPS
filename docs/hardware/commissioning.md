# Hardware Commissioning

Use this guide to bring up a tag and anchors, connect them to an IPS backend, and
verify that the dashboard receives positions. It complements the
[hardware overview](README.md), [firmware guide](../../firmware/README.md),
[MQTT protocol](../protocols/firmware-backend/README.md) and
[positioning algorithms](../backend/positioning-algorithms.md).

## Before flashing

Prepare:

- The backend, PostgreSQL and MQTT broker. For local setup, follow
  [Backend Setup](../../backend/README.md#setup).
- A scaled floor-plan image and measured anchor locations on that plan.
- At least three anchors, placed so their coordinates are not collinear.
- PlatformIO and the programming cable for the board.

**Check the board target before flashing:** the hardware overview identifies the
module as an ESP32-S3 Super Mini, while `firmware/platformio.ini` currently selects
the PlatformIO board profile `esp32-s3-devkitc-1`. Confirm that the profile and
upload method match the exact board revision in use.

## Configure firmware and broker access

From `firmware/`, create the local secrets file:

```bash
cp secrets.ini.example secrets.ini
```

On PowerShell, use `Copy-Item secrets.ini.example secrets.ini`. The local
`secrets.ini` is ignored by Git; do not commit it.

Edit these values:

- `[secrets] network_ap_pass` — password for the device's setup access point.
  The example value is for development only.
- `[secrets_development] mqtt_server`, `mqtt_user` and `mqtt_pass` — broker
  reachable by development firmware.
- `[secrets_release] mqtt_server`, `mqtt_user` and `mqtt_pass` — production
  broker host and credentials. These must match the broker values in
  the [deployment environment template](../../deploy/.env.example).

The broker addresses and credentials in `secrets.ini.example` are examples;
replace them in both profiles.

The MQTT host must be reachable **from the device's Wi-Fi network**. For a local
broker, use the computer's LAN address, not `localhost`. The firmware compiles
the broker host and credentials into the binary; the Wi-Fi setup portal does
not configure MQTT. The current firmware uses MQTT on port `1883` without TLS.
Restrict broker access to trusted device networks.

## Build and flash

From `firmware/`, choose the profile that matches the role and build type:

| Role | Development | Release |
| --- | --- | --- |
| Tag | `esp32_development_tag` | `esp32_release_tag` |
| Anchor | `esp32_development_anchor` | `esp32_release_anchor` |

Build and upload, for example:

```bash
pio run -e esp32_development_tag
pio run -t upload -e esp32_development_tag
```

Use the corresponding anchor or release profile as needed. For release builds,
the serial `upload_port` examples in `platformio.ini` are commented out; set the
correct local port if PlatformIO does not detect the board. Do not commit
machine-specific port settings or secrets.

For the IPS Device board, connect the programming cable first, then turn on the
board's main power. Open the serial monitor at `115200` baud when diagnosing
startup or connectivity:

```bash
pio device monitor -e esp32_development_tag
```

Development firmware enables `IOTWEBCONF_DEBUG_PWD_TO_SERIAL`, which can print
Wi-Fi passwords to the serial log. Do not share those logs; use a release build
for production devices.

See the [firmware README](../../firmware/README.md) for all build environments
and flags.

## Connect the device to Wi-Fi

The firmware uses a configuration access point if it has no usable Wi-Fi
configuration or cannot connect. The SSID is `Tag` or `Anchor`, depending on the
firmware profile; the access-point password is `network_ap_pass` from
`secrets.ini`.

1. Power on the device and connect a computer or phone to its setup access point.
2. Follow the captive-portal page to enter the Wi-Fi network name and password.
3. Confirm in the development serial log that the device joins the network.

Wi-Fi credentials are stored by the device configuration portal. MQTT host and
credentials remain build-time firmware settings, so changing them requires
updating `secrets.ini`, rebuilding and reflashing the device.

## Place devices and verify positioning

1. Open the dashboard and create or select a map with a floor-plan image.
2. Set the map scale using a known real-world distance. Positions use meters from
   the top-left corner of the map.
3. Wait for each device's service telemetry. The backend creates a device record
   automatically from its MAC address and reported type; no manual device
   registration is needed.
4. Pin the anchors to the map and set each anchor's measured `(x_m, y_m)`
   placement. Place at least three anchors with non-collinear coordinates.
5. Pin the tag to the same map and move it within the anchor coverage area.
6. Confirm the tag position updates on the map and that the device status is
   active.

The backend health endpoint checks the API, database and MQTT broker, not the
radio link between tags and anchors. A healthy API alone does not confirm that
the devices are publishing or ranging.

### If no position appears

- **The device is absent from the dashboard:** verify Wi-Fi association, the
  broker hostname and credentials in the selected firmware profile, and the
  development serial log. A service message is what creates the device record.
- **The device appears but is inactive:** check that it can reach MQTT and that
  the broker credentials match the deployment configuration.
- **The tag has no position:** confirm the map has a scale, the tag and at least
  three anchors are pinned to it, the anchors have placements, and the anchors
  are not collinear. Check the positioning and MQTT logs for rejected ranges.
- **The position is offset:** verify the map scale, anchor coordinates and
  device heights. See [positioning algorithms](../backend/positioning-algorithms.md)
  for height projection and filtering behavior.

## Optional Wi-Fi heatmap check

The Network and Channel heatmaps use scans that have a tag position. A one-off
Wi-Fi scan without UWB position does not create a heatmap sample. For the
positioned UWB/Wi-Fi snapshot flow and tag scan-filter configuration, see the
[MQTT protocol guide](../protocols/firmware-backend/README.md) and
[Wi-Fi heatmap algorithms](../frontend/wifi-heatmaps.md).
