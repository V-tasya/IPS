# Hardware

UWB Tag/Anchor board v1.0 for the Indoor Positioning System (IPS). The same PCB can be used as a mobile **Tag** or as a fixed **Anchor**. The role is selected by the firmware.

**Project on OSHWLab:** https://oshwlab.com/arseni/project_zfcjwvib

![3D view](assets/hardware/uwb-tag-anchor-v1.0-view-3d-top-side.png)

## Specification

| Parameter   | Value                                      |
| ----------- | ------------------------------------------ |
| Revision    | v1.0 (2026-10-02)                          |
| Board size  | 91.2 × 40.8 mm                             |
| MCU         | ESP32-S3 Super Mini                        |
| UWB module  | Ai-Thinker BU01 (Decawave DW1000)          |
| Power       | USB-C 5 V or battery (via MH-CD42 module)  |
| Logic level | 3.3 V                                      |
| EDA         | EasyEDA (OSHWLab)                          |
| License     | MIT                                        |

## Main components

| Ref.     | Part                     | Purpose                                      |
| -------- | ------------------------ | -------------------------------------------- |
| U1       | ESP32-S3 Super Mini      | Main MCU, Wi-Fi scanning, communication      |
| U2       | Ai-Thinker BU01 (DW1000) | UWB ranging (TWR)                            |
| U3       | TPAP2112K-3.3TRG1        | 3.3 V LDO regulator                          |
| USB1     | USB-C connector          | 5 V input (5.1 kΩ on CC1/CC2)                |
| SW3, SW4 | MK-12C02-G020            | Slide switches: VBUS/BAT and OFF/ON          |
| SW1, SW2 | Tactile buttons          | User buttons (via 100 Ω resistors)           |

## Power

- **VBUS/BAT** switch: selects the power source mode (USB or battery).
- **OFF/ON** switch: turns the board on and off.
- **VIN / GND / OUT** pins: used to connect the **MH-CD42** power module. `VIN` is powered from VBUS, `OUT` supplies 5 V to the board.
- The 3.3 V rail is provided by the U3 LDO.

## Interfaces

- **ESP32-S3 ↔ UWB module:** SPI (CS, SCLK, MOSI, MISO) plus IRQ, RSTn, WAKEUP and EXTON control lines.
- **Spare pins:** `TX`, `RX`, `1`, `2`, `3`, `7`, `GND`, `5V`, `3V3`. They are free for connecting additional electronics.

## Flashing

To flash the microcontroller, follow this order strictly:

1. Connect the programming cable first.
2. Only then turn on the main power of the board.

## Design files

### Schematic

![Schematic](assets/hardware/uwb-tag-anchor-v1.0-schematic.svg)

### PCB

<table width="100%">
  <tr>
    <th width="50%">Top</th>
    <th width="50%">Bottom</th>
  </tr>
  <tr>
    <td><img src="assets/hardware/uwb-tag-anchor-v1.0-view-2d-top-side.svg" alt="PCB top" width="100%"></td>
    <td><img src="assets/hardware/uwb-tag-anchor-v1.0-view-2d-bottom-side.svg" alt="PCB bottom" width="100%"></td>
  </tr>
</table>

### PCB layout

<table width="100%">
  <tr>
    <th width="50%">Top</th>
    <th width="50%">Bottom</th>
  </tr>
  <tr>
    <td><img src="assets/hardware/uwb-tag-anchor-v1.0-pcb-top-side.svg" alt="PCB layout top" width="100%"></td>
    <td><img src="assets/hardware/uwb-tag-anchor-v1.0-pcb-bottom-side.svg" alt="PCB layout bottom" width="100%"></td>
  </tr>
</table>