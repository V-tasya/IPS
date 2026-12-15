# Documentation Index

Use this page to find the project documentation by topic.

## Architecture

- [System Communication Flow](architecture/README.md) — a sequence diagram showing
  how the user interface, backend, MQTT broker, tag, and anchors interact.

## Backend

- [Backend Documentation](backend/README.md) — backend APIs, services, data
  processing, and development notes.
- [Backend Positioning Algorithms](backend/positioning-algorithms.md) — UWB range
  preparation, weighted trilateration and Kalman filtering.

## Frontend

- [Frontend Documentation](frontend/README.md) — frontend structure, UI flows,
  API integration, and real-time updates.
- [Wi-Fi Heatmap Algorithms](frontend/wifi-heatmaps.md) — RSSI interpolation,
  channel overlap, power aggregation, ranking and limitations.

## Hardware

- [Hardware Documentation](hardware/README.md) — the IPS Device board, power setup,
  interfaces, schematic, PCB views, and prototype photo.
- [Hardware Commissioning](hardware/commissioning.md) — provisioning Wi-Fi and MQTT,
  flashing firmware, placing devices, and checking live positioning.

## Deployment

- [Production Deployment and Operations](../deploy/README.md) — server configuration,
  deployments, health checks, and database backup/restore.

## Communication

- [Firmware-Backend MQTT Protocol](protocols/firmware-backend/README.md) —
  start here for the communication overview, MQTT topics, and delivery
  behavior. The README links to the AsyncAPI contract and message schemas.

## Database

- [Database Schema](database/README.md) — the entity-relationship diagram,
  tables, relationships, constraints, and enums.