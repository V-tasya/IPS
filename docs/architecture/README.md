# System Communication Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as User
    participant Front as Frontend
    participant Backend as Backend
    participant Broker as MQTT Broker
    participant Tag as Tag
    participant Anchors as Anchors
    actor Op as Operator

    rect rgba(120, 140, 200, 0.10)
        Note over User,Op: Phase 1: One-off Wi-Fi scan
        User->>Front: Click Scan
        Front->>Backend: POST /api/devices/{device_id}/scan
        Backend->>Broker: publish ips/v1/tag/{mac}/cmd/scan ({})<br/>QoS 1, not retained
        Backend-->>Front: 202 Accepted (request accepted, not the scan result)
        Broker->>Tag: Deliver command (QoS 0)
        Note right of Tag: Wi-Fi scan, no filter, up to 15 s
        Tag->>Broker: publish .../telemetry/scan (QoS 0)<br/>tag MAC, ts, networks: SSID, MAC, channel, RSSI
        Broker->>Backend: Deliver scan result
        alt Result received within 20 s
            Backend-->>Front: WebSocket event wifi_scan (topic wifi_scans)
            Front-->>User: Show result
        else No result after 20 s
            Front-->>User: Show that the tag did not respond
        end
    end

    rect rgba(120, 200, 140, 0.10)
        Note over User,Op: Phase 2: Wi-Fi filter configuration
        Front->>Backend: GET /api/wifi-networks and GET /api/devices/{device_id}/scan-config
        Backend-->>Front: Network list and current selection
        User->>Front: Select networks and save
        Front->>Backend: PUT /api/devices/{device_id}/scan-config (wifi_network_ids)
        Backend->>Broker: publish ips/v1/tag/{mac}/config/scan (ScanConfig)<br/>QoS 1, retained
        Broker->>Tag: Deliver ScanConfig (QoS 0)<br/>retained: also delivered on next subscribe
        Note right of Tag: Applies filter. No scan, no acknowledgement
    end

    rect rgba(220, 170, 90, 0.10)
        Note over User,Op: Phase 3: Continuous UWB measurements and position on the map
        loop Timer: 200 ms (development) / 25 ms (release)
            Note over Tag,Anchors: UWB ranging between tag and anchors (not via MQTT)
            opt At least 3 anchors
                Tag->>Broker: publish .../telemetry/uwb-realtime (QoS 0)<br/>ts, anchors: MAC, dist, RSSI, FPP
                Broker->>Backend: Deliver measurements
                opt Position computed (trilateration + Kalman filter)
                    Backend-->>Front: WebSocket event uwb (topic uwb:{map_id})
                    Front-->>User: Update tag marker
                end
            end
        end
    end

    rect rgba(190, 120, 190, 0.10)
        Note over User,Op: Phase 4: Tag and anchor status
        par Tag
            loop Every 1000 ms after time sync
                Tag->>Broker: publish ips/v1/device/{mac}/service (QoS 0)<br/>MAC, ts, device type, st, bat
            end
        and Anchor
            loop Every 1000 ms after time sync
                Anchors->>Broker: publish ips/v1/device/{mac}/service (QoS 0)<br/>MAC, ts, device type, st, bat
            end
        end
        Broker->>Backend: Deliver status
        Backend-->>Front: WebSocket event service (topic service)
        opt Unexpected connection loss (Last Will set on connect)
            Broker->>Backend: publish Last Will (QoS 0, not retained)<br/>st=inactive, bat=0, ts=0
            Backend-->>Front: WebSocket event service (topic service)
        end
    end

    rect rgba(220, 120, 120, 0.10)
        Note over User,Op: Phase 5: UWB + Wi-Fi snapshot on button press
        Op->>Tag: Press physical button
        alt Wi-Fi filter is not configured
            Note over Tag: Task finishes without snapshot
        else Filter is configured
            Note right of Tag: Collects UWB and Wi-Fi (by filter) for up to 3 s
            opt Both UWB and Wi-Fi data present
                Tag->>Broker: publish .../telemetry/uwb-scan (QoS 0)<br/>ts, UWB measurements with dt, Wi-Fi scans with dt
                Broker->>Backend: Deliver snapshot
                opt Position computed and Wi-Fi measurements present
                    Backend-->>Front: WebSocket event map_wifi_scan (topic map_wifi_scans:{map_id})
                    Front-->>User: Update radio map
                end
            end
        end
        Note over Backend,Front: The uwb position event is not sent in this scenario
    end
```