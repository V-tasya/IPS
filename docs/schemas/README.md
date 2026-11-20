# MQTT schemas

This directory contains JSON schemas for MQTT payloads and an AsyncAPI contract
for data exchange between firmware, the MQTT broker, and the backend.

- [`mqtt-firmware-backend.asyncapi.yaml`](./mqtt-firmware-backend.asyncapi.yaml)
  describes MQTT topics and message operations.
- `*.schema.yaml` files describe JSON payload structures and validation constraints.
- `{mac}` in a topic is the device MAC address represented by 12 uppercase
  hexadecimal characters, for example `001122334401`. Colons are not used.
- `ts` fields contain Unix timestamps in milliseconds.
- `dt` fields contain offsets in milliseconds relative to `ts`.

> The examples in the schemas are valid JSON examples. JSON Schema fields define
> required properties and value constraints.

## Exchange model

```mermaid
sequenceDiagram
    autonumber
    actor User as Frontend User
    participant Front as Frontend UI
    participant Backend as Backend Server
    participant Broker as MQTT Broker
    participant Tag as UWB Tag (Hardware)
    actor Op as Field Operator

    rect
        Note over User, Tag: Phase 1: Target Wi-Fi Network Discovery & Configuration
        User->>Front: Click "Scan Network"
        Front->>Backend: Request Wi-Fi scan
        Backend->>Broker: publish: ips/v1/tag/{mac}/cmd/scan ({})
        Broker->>Tag: Deliver scan command

        activate Tag
        Note right of Tag: Pause UWB-realtime.<br/>Scan surrounding Wi-Fi networks.
        Tag->>Broker: publish: ips/v1/tag/{mac}/telemetry/scan (ScanSnapshotTelemetry)
        deactivate Tag

        Broker->>Backend: Deliver ScanSnapshotTelemetry (scans[])
        Backend-->>Front: Return list of detected networks
        Front-->>User: Display available networks

        User->>Front: Select & confirm target network(s)
        Front->>Backend: Submit target network configuration
        Backend->>Broker: publish: ips/v1/tag/{mac}/config/scan (ScanConfig)
        Broker->>Tag: Deliver ScanConfig (net[])
        Note right of Tag: Store target network filter
    end

    rect
        Note over Front, Tag: Phase 2: Continuous Background Telemetry
        par Service Heartbeat
            loop Every 3000 ms (configurable)
                Tag->>Broker: publish: ips/v1/device/{mac}/service (ServiceTelemetry)
                Broker->>Backend: Deliver device health (bat, st)
            end
        and Real-Time UWB Streaming
            loop Every 200 ms (configurable)
                Tag->>Broker: publish: ips/v1/tag/{mac}/telemetry/uwb-realtime (UwbRealtimeTelemetry)
                Broker->>Backend: Deliver anchor ranges (dist, rssi, fpp)
                Backend-->>Front: Push real-time coordinates
            end
        end
    end

    rect
        Note over Front, Op: Phase 3: On-Demand UWB & Wi-Fi Scan Snapshot
        Op->>Tag: Stop at point & press physical button
        activate Tag
        Note right of Tag: Pause UWB-realtime.<br/>Burst UWB ranging (dt) & filtered<br/>Wi-Fi scanning (ScanConfig only).
        Tag->>Broker: publish: ips/v1/tag/{mac}/telemetry/uwb-scan (UwbScanSnapshotTelemetry)
        deactivate Tag
        Note right of Tag: Resume UWB-realtime streaming

        Broker->>Backend: Deliver UwbScanSnapshotTelemetry (uwb[], scans[])
        Backend-->>Front: Render calibration / radio map point
    end
```

## Topics and payloads

| Direction | Topic | Payload | When it is sent |
| --- | --- | --- | --- |
| Backend -> Tag | `ips/v1/tag/{mac}/cmd/scan` | Empty object `{}` | The user starts network discovery |
| Tag -> Backend | `ips/v1/tag/{mac}/telemetry/scan` | [`ScanSnapshotTelemetry`](./scan-snapshot-telemetry.schema.yaml) | The tag responds to discovery with a one-shot network snapshot |
| Backend -> Tag | `ips/v1/tag/{mac}/config/scan` | [`ScanConfig`](./scan-config.schema.yaml) | After the user selects target networks |
| Tag -> Backend | `ips/v1/tag/{mac}/telemetry/uwb-realtime` | [`UwbRealtimeTelemetry`](./uwb-realtime-telemetry.schema.yaml) | During continuous UWB ranging |
| Tag -> Backend | `ips/v1/device/{mac}/service` | [`ServiceTelemetry`](./service-telemetry.schema.yaml) | Periodically or when device status changes |
| Tag -> Backend | `ips/v1/tag/{mac}/telemetry/uwb-scan` | [`UwbScanSnapshotTelemetry`](./uwb-scan-snapshot-telemetry.schema.yaml) | After an explicit on-demand snapshot |
| Tag -> Backend | `ips/v1/tag/{mac}/telemetry/uwb` | [`UwbSnapshotTelemetry`](./uwb-snapshot-telemetry.schema.yaml) | For a separate one-shot UWB snapshot |

## `ScanConfig`: purpose and lifetime

The discovery command does not change the persistent configuration of the tag.
It only triggers a one-time scan of surrounding networks.

`ScanConfig` defines the persistent network filter used by the tag. The filter
remains active until the backend sends another `ScanConfig`.

```json
{
  "net": [
    {
      "mac": "00112233440A",
      "ssid": "Office",
      "channel": 6
    },
    {
      "mac": "00112233440B",
      "ssid": "Office_Guest",
      "channel": 11
    }
  ]
}
```

The tag processes `ScanConfig` as follows:

1. Reads the `net` array.
2. Gets `mac` and `channel` for every entry.
3. Passes the `(MAC address, channel)` pairs to the scan callback.
4. Uses the configured networks as a filter during subsequent snapshot scans.

Every network entry requires:

- `mac`: network MAC address containing 12 uppercase hexadecimal characters.
- `ssid`: network name.
- `channel`: integer from 1 through 13.

Send `ScanConfig`:

- after the user selects target networks;
- again after tag restart or reconnection if the firmware does not persist the
  configuration in flash;
- whenever the target network list or channels change.

### Resetting the network filter

Sending an empty array resets the persistent network filter:

```json
{
  "net": []
}
```

After reset, subsequent scan sessions run without filtering and may include all
discovered networks.

`ScanConfig` does not start a scan. It defines the filter for future
Wi-Fi scan operations. `cmd/scan` starts discovery of all currently surrounding
networks.

## Realtime and snapshot telemetry

### Realtime UWB

[`UwbRealtimeTelemetry`](./uwb-realtime-telemetry.schema.yaml) represents a
high-frequency stream of UWB measurements:

```json
{
  "mac": "001122334401",
  "ts": 1789983585000,
  "anc": [
    {
      "mac": "001122334402",
      "dist": 2.15,
      "rssi": -85.5,
      "fpp": -88.2
    }
  ]
}
```

- `dist` is the distance to the anchor in meters.
- `rssi` is the received signal strength in dBm.
- `fpp` is the first-path power in dBm.
- Each MQTT message has its own `ts`, so realtime payloads do not need `dt`.

### UWB scan snapshot

[`UwbScanSnapshotTelemetry`](./uwb-scan-snapshot-telemetry.schema.yaml) combines
multiple UWB ranging bursts and one or more Wi-Fi/BLE scans into a snapshot of
one physical location:

- `ts` is the base timestamp for the snapshot.
- `uwb[].dt` is the UWB measurement offset relative to `ts`.
- `scans[].dt` is the scan offset relative to `ts`.
- `scans[].type` is `wifi` or `ble`.
- `scans[].net[]` contains networks detected during the scan.

```json
{
  "mac": "001122334401",
  "ts": 1789983585000,
  "uwb": [
    {
      "dt": 0,
      "anc": [
        {
          "mac": "001122334402",
          "dist": 2.15,
          "rssi": -85.5,
          "fpp": -88.2
        }
      ]
    }
  ],
  "scans": [
    {
      "dt": 100,
      "type": "wifi",
      "net": [
        {
          "mac": "AABBCC112233",
          "ssid": "Office",
          "channel": 6,
          "rssi": -65
        }
      ]
    }
  ]
}
```

## Service telemetry

[`ServiceTelemetry`](./service-telemetry.schema.yaml) reports device availability,
battery level, and operational status:

```json
{
  "mac": "001122334401",
  "ts": 1788790500000,
  "type": "tag",
  "bat": 85,
  "st": "active"
}
```

- `type` is `tag` or `anchor`.
- `bat` is battery level from 0 through 100 percent.
- `st` is `active`, `inactive`, or `error`.

Service telemetry is health information and is not used to calculate coordinates.

