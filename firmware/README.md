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
built-in ESP32 debug adapter. Release environments use the configured serial
ports from `platformio.ini`.

## Lint

- `pio check` — lint default configs
- `pio check -e <config>` — lint specific config

### Linting Tool

Linting is performed using **cppcheck** with the following flags:

```ini
cppcheck: 
    --inline-suppr 
    --enable=performance
    --suppress=unusedFunction 
    --suppress=*:*.pio/libdeps/* 
    --error-exitcode=1
    --std=c++17
    --max-configs=1
    -j 4
```

- `--inline-suppr` — allows suppressing errors via comments in code
- `--enable=performance` — check for performance issues
- `--suppress=unusedFunction` — ignore unused functions (`setup()`, `loop()`, etc.)
- `--suppress=*:*.pio/libdeps/*` — ignore external dependencies
- `--error-exitcode=1` — exit with code 1 on errors
- `--std=c++17` — C++17 standard
- `--max-configs=1` — analyze single config
- `-j 4` — use 4 threads

Full configuration is in `platformio.ini` under `[env]` section.

## Firmware

- `*.bin` — compiled firmware binaries
- `*.elf` — executable files

## Configuration Flags & Defines

Build flags and definitions configured in `platformio.ini` via `-D`:

### Wi-Fi Configuration

| Define / Flag | Default Value | Description |
|---|---|---|
| `AP_SSID` | `"Tag"` | AP SSID for WiFiManager configuration portal |
| `AP_PASS` | `"12345678"` | AP password for WiFiManager configuration portal |
| `WIFI_CONNECT_TIMEOUT` | `15` | Timeout for connecting to Wi-Fi network (in seconds) |
| `WIFI_RECONNECT_INTERVAL` | `60000` | Reconnect interval after Wi-Fi connection loss (in ms) |

### MQTT Configuration

| Define / Flag | Default Value | Description |
|---|---|---|
| `MQTT_SERVER` | `"broker.mqtt-dashboard.com"` | MQTT broker hostname / IP address |
| `MQTT_PORT` | `1883` | MQTT broker port |
| `MQTT_BUFFER_SIZE` | `256` | Maximum MQTT client buffer size for packet payload (in bytes) |
| `MQTT_KEEPALIVE` | `15` | Keep-alive ping interval (in seconds) |
| `MQTT_SOCKET_TIMEOUT` | `5` | Socket operation timeout for MQTT client (in seconds) |
| `MQTT_RECONNECT_INTERVAL` | `5000` | Reconnect interval after MQTT connection loss (in ms) |

### Platform & Build Modes (ESP32-S3)

| Define / Flag | Value | Description |
|---|---|---|
| `BOARD_HAS_PSRAM` | — | Enables external PSRAM support and initialization |
| `ARDUINO_USB_MODE` | `1` | Built-in ESP32-S3 USB controller mode |
| `ARDUINO_USB_CDC_ON_BOOT` | `1` (dev) / `0` (release) | Automatically start USB CDC (Serial) on boot |
| `LOGGER_LEVEL` | `LOG_INFO+LOG_WARN+LOG_ERROR` (dev) / `LOG_NONE` (release) | Enabled logger levels |
| `DEBUG_MODE` | `1` (dev) | Development build mode |
| `RELEASE_MODE` | `1` (release) | Release build mode |
| `TAG` | `1` (tag envs) | Device role: Tag |
| `ANCHOR` | `1` (anchor envs) | Device role: Anchor |

### UWB Configuration (Decawave DW1000)

| Define / Flag | Default Value | Scope | Description |
|---|---|---|---|
| `PIN_RST` | `8` | Tag / Anchor | Hardware reset GPIO pin for DW1000 (RST) |
| `PIN_IRQ` | `6` | Tag / Anchor | Interrupt GPIO pin from DW1000 (IRQ) |
| `PIN_SS` | `10` | Tag / Anchor | SPI Chip Select GPIO pin (SS) |
| `NET_ID` | `10` | Tag / Anchor | UWB network identifier (PAN ID / Network ID) |
| `ANTEN_DELAY` | `16396` | Tag / Anchor | DW1000 transceiver antenna calibration delay |
| `UWB_REPLY_DELAY_US` | `7000` | Tag / Anchor | Delayed UWB response interval (in microseconds) |
| `UWB_RECONNECT_INTERVAL_MS` | `3000` (dev) / `1000` (release) | Tag / Anchor | Watchdog timeout for UWB session inactivity |
| `UWB_SCAN_SESSION_DURATION_MS` | `1000` (dev) / `500` (release) | Tag | Timeout for anchor discovery responses (in ms) |
| `UWB_RANGING_SESSION_DURATION_MS` | `1000` (dev) / `300` (release) | Tag | Timeout for two-way ranging step with each anchor (in ms) |
| `UWB_ANCHOR_MANAGER_MAX_ANCHORS` | `4` | Tag development | Maximum number of simultaneously tracked anchors in memory |

The UWB GPIO mapping is the same for tag and anchor environments. The
development tag and anchor environments use different debug-adapter serial
identifiers, while release environments use `/dev/cu.usbmodem1101` (tag) and
`/dev/cu.usbmodem1201` (anchor); update these local paths when necessary.
