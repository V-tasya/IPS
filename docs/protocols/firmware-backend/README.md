# Firmware-Backend MQTT Protocol

This directory documents data exchange between IPS devices, the MQTT broker, and
the backend. This README provides a brief overview of the message flows; the
exact channels and formats are defined in the [AsyncAPI contract](./firmware-backend.asyncapi.yaml)
and message schemas.

## Where to Find Details

- [`firmware-backend.asyncapi.yaml`](./firmware-backend.asyncapi.yaml) —
  MQTT topics, message directions, operations, QoS, and retained settings.
- The `*.schema.yaml` files in [`schemas/`](./schemas/) define payload structures
  and field constraints.

## Conventions

- `{mac}` in a topic is the device MAC address: 12 uppercase hexadecimal
  characters without colons, for example `001122334401`.
- `ts` is a Unix timestamp in milliseconds.
- `dt` is an offset in milliseconds relative to `ts`.

## Participants

- **User** — uses the web interface to request a one-off Wi-Fi scan or choose
  networks for the scan filter.
- **Operator** — is near the tag and presses its physical button to start a UWB
  and Wi-Fi snapshot. The operator may be the same person as the user.
- **Frontend** — the web application. It sends REST requests to the backend and
  receives live updates over WebSocket.
- **Backend** — the IPS server. It handles frontend requests, sends MQTT
  commands and configuration, processes and stores telemetry, and calculates
  tag positions when there is enough data.
- **MQTT broker** — routes MQTT messages between the backend and devices. It
  does not start scans or process measurements.
- **Tag** — the mobile device that performs Wi-Fi scans and UWB ranging.
- **Anchors** — stationary UWB devices with known positions on the map. They
  respond to the tag's UWB ranging and publish their status to the backend.

### Communication Links

- **REST API** — carries requests from the frontend to the backend.
- **MQTT** — carries commands and configuration from the backend to devices,
  and device telemetry back to the backend.
- **WebSocket** — carries live backend updates to the frontend; it is separate
  from MQTT.
- **UWB radio** — carries ranging exchanges between the tag and anchors. The
  MQTT broker is not involved in these exchanges.

## Topics and Messages

The table shows the publisher's QoS. The backend publishes commands with QoS 1,
but the tag subscribes with QoS 0, so delivery to the device uses QoS 0.

| Direction | Topic | Payload | QoS | Retained | When used |
| --- | --- | --- | --- | --- | --- |
| Backend → Tag | `ips/v1/tag/{mac}/cmd/scan` | Empty object `{}` | 1 | No | Request a one-off Wi-Fi scan without a filter |
| Tag → Backend | `ips/v1/tag/{mac}/telemetry/scan` | [`ScanSnapshotTelemetry`](./schemas/scan-snapshot-telemetry.schema.yaml) | 0 | No | Result of a one-off Wi-Fi scan |
| Backend → Tag | `ips/v1/tag/{mac}/config/scan` | [`ScanConfig`](./schemas/scan-config.schema.yaml) | 1 | Yes | Set the filter for subsequent scans; firmware currently uses the first network in `net` |
| Tag → Backend | `ips/v1/tag/{mac}/telemetry/uwb-realtime` | [`UwbRealtimeTelemetry`](./schemas/uwb-realtime-telemetry.schema.yaml) | 0 | No | Periodic UWB measurements used to calculate the tag's position |
| Tag/Anchor → Backend | `ips/v1/device/{mac}/service` | [`ServiceTelemetry`](./schemas/service-telemetry.schema.yaml) | 0 | No | Periodic device status (tag: 1 s; anchor: 2 s in development, 1 s in release) |
| Tag → Backend | `ips/v1/tag/{mac}/telemetry/uwb-scan` | [`UwbScanSnapshotTelemetry`](./schemas/uwb-scan-snapshot-telemetry.schema.yaml) | 0 | No | UWB and filtered Wi-Fi snapshot triggered by the tag's button |
| Tag → Backend | `ips/v1/tag/{mac}/telemetry/uwb` | [`UwbSnapshotTelemetry`](./schemas/uwb-snapshot-telemetry.schema.yaml) | 0 | No | Defined in the contract and handled by the backend, but not currently published by firmware |

## How Exchanges Are Triggered

- **One-off Wi-Fi scan (`cmd/scan` → `telemetry/scan`).** The user starts a scan
  in the interface. The backend sends a command to the tag, which scans available
  networks without a filter and publishes the result. The backend receives and
  saves the discovered networks.
- **Wi-Fi filter (`config/scan`).** The user selects networks in the interface;
  the backend saves the selection and sends it to the tag. This is configuration,
  not a scan command: the tag applies the filter to later Wi-Fi scans for a UWB
  and Wi-Fi snapshot. Firmware currently uses only the first network in `net`;
  an empty `net` resets the filter. The broker retains the latest configuration
  and delivers it when the tag subscribes.
- **Realtime UWB measurements (`telemetry/uwb-realtime`).** The tag starts
  measurements automatically on a firmware timer, without a user request, and
  publishes successful cycles. The backend uses them to update the tag's
  position.
- **Device status (`device/{mac}/service`).** The tag publishes its status and
  device data every second. Anchors publish every 2 seconds in development and
  every second in release. The backend receives these messages to update the
  device state.
- **UWB and Wi-Fi snapshot (`telemetry/uwb-scan`).** The operator starts
  collection using the physical button on the tag. If a Wi-Fi filter is
  configured, the tag collects UWB measurements and filtered Wi-Fi scan results
  for up to 3 seconds, then publishes the snapshot. The backend saves the data
  for calibration and the radio map.
- **UWB snapshot (`telemetry/uwb`).** The channel and backend handler are defined,
  but firmware does not currently publish to it; there is no active trigger for
  this flow.

See the schemas linked in the table for payload fields and constraints.

