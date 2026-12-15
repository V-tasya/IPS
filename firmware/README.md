# Firmware (PlatformIO)

## Configurations

| Config |
|---|
| `esp32_development_anchor` |
| `esp32_development_tag` |
| `esp32_release_tag` |
| `esp32_release_anchor` |

All environments target an **ESP32-S3 DevKitC-1** with Arduino, 160 MHz CPU,
4 MB flash, QIO flash mode, and PSRAM enabled. The serial monitor speed is
`115200`.

The hardware overview identifies the board module as an **ESP32-S3 Super Mini**.
The PlatformIO target is currently `esp32-s3-devkitc-1`; verify that target and
the upload method for the exact board revision before flashing. See the
[commissioning guide](../docs/hardware/commissioning.md).

Before building, copy `secrets.ini.example` to the ignored local file
`secrets.ini` and set the Wi-Fi setup AP password and per-environment MQTT
credentials. These values are compiled into the firmware. The
[commissioning guide](../docs/hardware/commissioning.md) describes the setup.

## Scripts

Run from `firmware/`:

| Script | Command | What it does |
|---|---|---|
| pio check | `pio check -e <config>` | lint |
| pio run | `pio run -e <config>` | compile project |
| pio upload | `pio run -t upload -e <config>` | upload firmware |

Multiple configs: `-e config1 -e config2`

Works with any command: `pio check -e config1 -e config2`, `pio run -e config1 -e config2`, etc.

If `-e config` is not specified, default configs will be used: `esp32_development_tag`, `esp32_development_anchor`

### Monitor

```bash
pio device monitor -e <config>
```

The monitor uses `115200` baud. Development environments upload through the
built-in ESP32 debug adapter. Release environments use serial upload; the
`upload_port` examples in `platformio.ini` are commented out, so set the local
port if PlatformIO does not detect the board.

## Lint

- `pio check` — lint default configs
- `pio check -e <config>` — lint specific config

### Linting Tool

Linting is performed using **cppcheck** with the following flags:

```ini
cppcheck:
    --inline-suppr
    --enable=warning,performance
    --suppress=unusedFunction
    --suppress=missingIncludeSystem
    --suppress=*:*.pio/libdeps/*
    --error-exitcode=1
    --std=c++17
    -j 4
```

- `--inline-suppr` — allows suppressing errors via comments in code
- `--enable=warning,performance` — check for warnings and performance issues
- `--suppress=unusedFunction` — ignore unused functions (`setup()`, `loop()`, etc.)
- `--suppress=missingIncludeSystem` — ignore missing system header warnings
- `--suppress=*:*.pio/libdeps/*` — ignore external library dependencies
- `--error-exitcode=1` — exit with code 1 on errors
- `--std=c++17` — C++17 standard
- `-j 4` — use 4 parallel threads

Full configuration is in `platformio.ini` under `[env]` section.

## Firmware

- `*.bin` — compiled firmware binaries
- `*.elf` — executable files

## Configuration Flags & Defines

Build flags and definitions configured in `platformio.ini` via `-D`:

### Wi-Fi & Captive Portal Configuration (`IotWebConf`)

| Define / Flag | Default Value / Source | Scope | Description |
|---|---|---|---|
| `NETWORK_AP_PASS` | `"12345678"` | All | Password for device AP mode used during initial Wi-Fi provisioning |
| `NETWORK_AP_SSID` | `"Tag"` / `"Anchor"` | Tag / Anchor | Default SSID broadcasted by the device AP in configuration mode |
| `NETWORK_WIFI_CONNECT_TIMEOUT_MS` | `5000` | All | Wi-Fi connection timeout (in ms) before falling back to AP configuration portal |
| `NETWORK_WIFI_RECONNECT_INTERVAL_MS` | `30000` | All | AP portal timeout / retry interval for Wi-Fi reconnection (in ms) |
| `IOTWEBCONF_CONFIG_DONT_USE_MDNS` | `1` | All | Disables mDNS responder in `IotWebConf` |
| `IOTWEBCONF_DEBUG_PWD_TO_SERIAL` | `1` | Dev | Prints configured Wi-Fi passwords and connection debug info to Serial |
| `IOTWEBCONF_DEBUG_DISABLED` | `1` | Release | Completely disables `IotWebConf` debug logs |
| `CORE_DEBUG_LEVEL` | `0` | Release | Disables ESP-IDF / Arduino core debug logs |

### MQTT Configuration

| Define / Flag | Default Value / Source | Scope | Description |
|---|---|---|---|
| `MQTT_SERVER` | `secrets.ini` | All | MQTT broker IP address or hostname, set separately for development and release |
| `MQTT_PORT` | `1883` | All | MQTT broker port |
| `MQTT_USERNAME` | `secrets.ini` | All | MQTT broker username, set separately for development and release |
| `MQTT_PASSWORD` | `secrets.ini` | All | MQTT broker password, set separately for development and release |
| `MQTT_KEEPALIVE_SEC` | `15` | All | MQTT keep-alive ping interval (in seconds) |
| `MQTT_RECONNECT_INTERVAL_MS` | `5000` | All | Interval between reconnect attempts after MQTT connection loss (in ms) |

### Hardware & Peripherals Configuration

| Define / Flag | Default Value | Scope | Description |
|---|---|---|---|
| `LED_PIN` | `48` | All | GPIO pin for WS2812 / NeoPixel addressable RGB status LED |
| `LED_COUNT_STATE_MAX` | `20` | All | Maximum capacity of the LED state registry array in `LedManager` |
| `BUTTON_1_PIN` | `4` | All | GPIO pin for Button 1 (used on Tag to trigger `UWBScanSnapshot` task) |
| `BUTTON_2_PIN` | `5` | All | GPIO pin for Button 2 (user/reserved input) |
| `TASK_RUNNER_QUEUE_SIZE` | `16` | All | Size of static FIFO task queues (priority and normal) in `TaskRunner` |

### Platform & Build Modes (ESP32-S3)

| Define / Flag | Value | Scope | Description |
|---|---|---|---|
| `BOARD_HAS_PSRAM` | — | All | Enables external PSRAM support and memory allocation |
| `ARDUINO_USB_MODE` | `1` | All | Built-in ESP32-S3 USB controller mode (OTG/CDC) |
| `ARDUINO_USB_CDC_ON_BOOT` | `1` | All | Automatically start USB CDC (Serial) on boot |
| `DEBUG_MODE` | `1` | Dev | Development build mode |
| `RELEASE_MODE` | `1` | Release | Release build mode |
| `LOGGER_LEVEL` | `LOG_INFO+LOG_WARN+LOG_ERROR+LOG_DEBUG` (dev) / `LOG_WARN+LOG_ERROR` (release) | All | Enabled logging levels for `Logger` |
| `TAG` | `1` | Tag envs | Device firmware role: Tag |
| `ANCHOR` | `1` | Anchor envs | Device firmware role: Anchor |

    ### DTO & Static Memory Allocation (Tag)

Defines fixed buffer capacities to prevent dynamic heap allocations and fragmentation:

| Define / Flag | Default Value | Scope | Description |
|---|---|---|---|
| `TAG_NETWORK_WIFI_SCAN_MAX` | `20` | Tag | Maximum number of Wi-Fi networks in `ScanConfigDTO`, `WiFiNetworkDTO`, `ScanSnapshotTelemetryDTO`, and `UWBScanSnapshotTelemetryDTO` |
| `TAG_UWB_SNAPSHOT_ITEMS_MAX` | `10` | Tag | Maximum number of historical UWB ranging samples in `UWBSnapshotTelemetryDTO` |
| `TAG_UWB_SCAN_SNAPSHOT_UWB_ITEMS_MAX` | `10` | Tag | Maximum number of UWB measurements in the combined `UWBScanSnapshotTelemetryDTO` |
| `TAG_UWB_SCAN_SNAPSHOT_WIFI_ITEMS_MAX` | `3` | Tag | Maximum number of Wi-Fi scan snapshots in the combined `UWBScanSnapshotTelemetryDTO` |
| `TAG_UWB_SCAN_SNAPSHOT_BUFFER_SIZE` | `8` | Tag | Capacity of the static FIFO ring buffer (`gtl::fifo_static`) for queued telemetry snapshots |

### Tag Tasks & Scheduling (in `tag/src/main.cpp`)

| Define / Flag | Default Value | Scope | Description |
|---|---|---|---|
| `TAG_UWB_REALTIME_INTERVAL_MS` | `200` | Tag | Periodic trigger interval for real-time UWB ranging task (`TagTask::UWBRealtime`) |
| `TAG_UWB_REALTIME_TIMEOUT_MS` | `200` | Tag | Watchdog timeout for a single cycle of the `UWBRealtime` task |
| `TAG_SCAN_SNAPSHOT_TIMEOUT_MS` | `4000` | Tag | Watchdog timeout for async Wi-Fi scan snapshot task triggered via MQTT (`TagTask::ScanSnapshot`) |
| `TAG_UWB_SCAN_SNAPSHOT_TIMEOUT_MS` | `4000` | Tag | Watchdog timeout for hybrid UWB + Wi-Fi snapshot task triggered by Button 1 (`TagTask::UWBScanSnapshot`) |
| `TAG_SERVICE_TELEMETRY_INTERVAL_MS` | `1000` | Tag | Interval for periodic service telemetry publishing (status, battery, error code) |

### UWB Configuration (Decawave DW1000)

| Define / Flag | Default Value | Scope | Description |
|---|---|---|---|
| `UWB_RST_PIN` | `8` | Tag / Anchor | Hardware reset GPIO pin for DW1000 (RST) |
| `UWB_IRQ_PIN` | `6` | Tag / Anchor | Interrupt GPIO pin from DW1000 (IRQ) |
| `UWB_SS_PIN` | `10` | Tag / Anchor | SPI Chip Select GPIO pin (SS) |
| `UWB_NET_ID` | `10` | Tag / Anchor | UWB network identifier (PAN ID) |
| `UWB_ANTENNA_DELAY` | `16396` | Tag / Anchor | DW1000 transceiver antenna calibration delay |
| `UWB_RANGING_REPLY_DELAY_US` | `7000` | Tag / Anchor | Delayed UWB response interval (in microseconds) for Two-Way Ranging (TWR) |
| `UWB_WATCHDOG_TIMEOUT_MS` | `3000` (dev) / `500` (release) | Tag / Anchor | Watchdog timeout for UWB radio inactivity before automatic reset |
| `TAG_UWB_ANCHORS_MAX` | `4` | Tag | Maximum number of simultaneously tracked anchors in memory and DTO stacks |
| `TAG_UWB_MIN_REQUIRED_ANCHORS` | `1` | Tag | Minimum number of valid anchor ranges required to publish telemetry |
| `TAG_UWB_MAX_ANCHOR_ERRORS` | `5` | Tag | Consecutive communication failure count before an anchor is evicted |
| `UWB_SCAN_SESSION_TIMEOUT_MS` | Tag: `2000` (dev) / `200` (release)<br>Anchor: `1000` (dev) / `40` (release) | Tag / Anchor | Timeout for anchor discovery/scan exchange session (in ms) |
| `UWB_RANGING_SESSION_TIMEOUT_MS` | Tag: `1200` (dev) / `50` (release)<br>Anchor: `1000` (dev) / `40` (release) | Tag / Anchor | Timeout for two-way ranging (TWR) exchange session with anchor (in ms) |

The UWB GPIO mapping is the same for tag and anchor environments. The
development tag and anchor environments use different debug-adapter serial
identifiers, while release environments use `/dev/cu.usbmodem1101` (tag) and
`/dev/cu.usbmodem1201` (anchor); update these local paths when necessary.
