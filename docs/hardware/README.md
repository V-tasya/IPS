# Hardware: IPS Device

**IPS Device** is a hardware platform for the Indoor Positioning System
(IPS). The same PCB can operate as a mobile **Tag** or a fixed **Anchor**; the
role is selected by the firmware.

**Project on OSHWLab:** https://oshwlab.com/arseni/project_zfcjwvib

![3D board view](assets/ips-device-v1.0-view-3d-top-side.png)

## Specification

| Parameter   | Value                                      |
| ----------- | ------------------------------------------ |
| Revision    | v1.0 (2026-10-02)                          |
| Board size  | 91.2 × 40.8 mm                             |
| MCU         | ESP32-S3 Super Mini                        |
| UWB module  | Ai-Thinker BU01 (Decawave DW1000)          |
| Power       | USB-C 5 V or 4,000 mAh battery via MH-CD42 |
| Logic level | 3.3 V                                      |
| EDA         | EasyEDA (OSHWLab)                          |
| License     | MIT                                        |

## Main Components

| Ref.     | Part                     | Purpose                                      |
| -------- | ------------------------ | -------------------------------------------- |
| U1       | ESP32-S3 Super Mini      | Main MCU, Wi-Fi scanning, communication      |
| U2       | Ai-Thinker BU01 (DW1000) | UWB ranging (TWR)                            |
| U3       | TPAP2112K-3.3TRG1        | 3.3 V LDO regulator                          |
| USB1     | USB-C connector          | 5 V input (5.1 kΩ on CC1/CC2)                |
| SW3, SW4 | MK-12C02-G020            | Slide switches: VBUS/BAT and OFF/ON          |
| SW1, SW2 | Tactile buttons          | User buttons (via 100 Ω resistors)           |

## Power

- The board uses an **MH-CD42** module for battery power. The connected battery
  has a capacity of **4,000 mAh**.
- **VIN** is connected directly to USB-C VBUS. It is not affected by the
  **VBUS/BAT** switch.
- **GND** is the common ground connection.
- **OUT** provides the module's external 5 V output to the board. The
  **VBUS/BAT** switch selects whether the board is powered from USB-C VBUS or
  from **OUT**.
- **OFF/ON** switch: turns the board on and off.
- The 3.3 V rail is provided by the U3 LDO.

## Interfaces

- The ESP32-S3 communicates with the DW1000 over SPI. See the schematic for
  pin assignments.

## Flashing

To flash the microcontroller, follow this order strictly:

1. Connect the programming cable first.
2. Only then turn on the main power of the board.

For firmware configuration, Wi-Fi/MQTT provisioning, map setup and a live
positioning check, see the [Hardware Commissioning Guide](commissioning.md).

## Design Files

### Schematic

![Schematic](assets/ips-device-v1.0-schematic.svg)

### PCB

<table width="100%">
  <tr>
    <th width="50%">Top</th>
    <th width="50%">Bottom</th>
  </tr>
  <tr>
    <td><img src="assets/ips-device-v1.0-view-2d-top-side.svg" alt="PCB top" width="100%"></td>
    <td><img src="assets/ips-device-v1.0-view-2d-bottom-side.svg" alt="PCB bottom" width="100%"></td>
  </tr>
</table>

### PCB Layout

<table width="100%">
  <tr>
    <th width="50%">Top</th>
    <th width="50%">Bottom</th>
  </tr>
  <tr>
    <td><img src="assets/ips-device-v1.0-pcb-top-side.svg" alt="PCB layout top" width="100%"></td>
    <td><img src="assets/ips-device-v1.0-pcb-bottom-side.svg" alt="PCB layout bottom" width="100%"></td>
  </tr>
</table>

## Prototype Photo

![Assembled IPS device](assets/ips-device-v1.0-assembled-photo.png)