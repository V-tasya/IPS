<table width="100%">
  <tr>
    <td width="160" align="center" valign="middle">
      <img src="docs/assets/ips-logo.png" alt="IPS logo" width="140">
    </td>
    <td valign="middle">
      <h1>IPS — Indoor Positioning System</h1>
    </td>
  </tr>
</table>

IPS is an indoor positioning system that tracks mobile tags on a floor plan. ESP32-S3 tags measure
their distance to fixed UWB anchors and scan nearby Wi-Fi networks. The backend receives device
data over MQTT, calculates positions and stores measurements; the web dashboard displays live
positions and Wi-Fi data on a map.

## What it does

- Displays maps, devices, anchor placements and live tag positions.
- Calculates tag positions from UWB ranging measurements.
- Collects Wi-Fi scans and visualizes measurements as map heatmaps.
- Shows device status and streams live updates to the dashboard.
- Connects ESP32-S3 tags and anchors to the backend through MQTT.

## How it works

```mermaid
flowchart LR
    User[Operator] --> Web[React dashboard]
    Web <-->|REST API and WebSocket| API[FastAPI backend]
    API <--> DB[(PostgreSQL)]
    API <-->|MQTT| Broker[MQTT broker]
    Broker <-->|MQTT telemetry and commands| Devices[ESP32-S3 tags and anchors]
    Tag[Tag] <-->|UWB ranging| Anchors[Fixed anchors]
    Devices --- Tag
    Devices --- Anchors
```

The tag performs UWB ranging directly with nearby anchors; those radio exchanges do not go through
the MQTT broker. It publishes measurements to the backend, which calculates positions and sends
updates to the dashboard over a WebSocket.

## Run locally

The local development setup runs PostgreSQL, the MQTT broker and the API in Docker, and the web
dashboard with Vite. You need:

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) with Docker Compose.
- [Node.js 24](https://nodejs.org/) and [pnpm](https://pnpm.io/); the frontend pins its pnpm version
  in `package.json`. If needed, enable Corepack with `corepack enable`.

### 1. Start the backend

```bash
git clone https://github.com/V-tasya/IPS.git
cd IPS/backend
cp .env.example .env
docker compose up --build -d
```

On PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

Wait until the `api`, `db` and `mqtt` services are running (`docker compose ps`). To load example
maps, devices, networks and telemetry, run the seed command after the API is healthy:

```bash
docker compose exec api seed
```

### 2. Start the dashboard

Open a second terminal at the repository root:

```bash
cd IPS/frontend
cp .env.example .env
pnpm install --frozen-lockfile
pnpm generate
pnpm dev
```

On PowerShell, use `Copy-Item .env.example .env` instead of `cp`. The generated API client is not
committed; `pnpm generate` creates it from `backend/openapi.json`.

Open the dashboard at **[http://localhost:5173](http://localhost:5173)**. The API is at
**[http://localhost:8000](http://localhost:8000)**, its interactive docs are at
**[http://localhost:8000/docs](http://localhost:8000/docs)**, and its health endpoint is at
**[http://localhost:8000/api/health](http://localhost:8000/api/health)**.

To stop the backend containers, run `docker compose down` from `backend/`. This keeps the database
volume. To also remove local database data, run `docker compose down -v` instead.

> **Local development only:** the example environment file contains development credentials. Do
> not use them for a publicly accessible deployment.

## Run the dashboard with mock data

The frontend includes an in-browser mock API and can be explored without Docker, the backend or
physical devices. From `frontend/`, install dependencies and generate the API client as shown above,
then set `VITE_API_MOCKS=true` in `frontend/.env` and run:

```bash
pnpm dev
```

The mock dashboard uses sample maps and simulated live data. Changes made to mock data are in memory
and reset when the page reloads.

## Repository layout

| Path | Description |
| --- | --- |
| [`backend/`](backend/README.md) | FastAPI service, REST and WebSocket APIs, database, MQTT integration and positioning |
| [`frontend/`](frontend/README.md) | React dashboard, maps, live updates and Wi-Fi visualizations |
| [`firmware/`](firmware/README.md) | PlatformIO firmware for ESP32-S3 tags and anchors |
| [`docs/`](docs/README.md) | Architecture, hardware, database and protocol documentation |
| [`deploy/`](deploy/) | Production Docker Compose stack and deployment script |

## Development

Each component has its own setup instructions and checks:

- [Backend setup, tests and API documentation](backend/README.md)
- [Frontend setup, scripts and UI documentation](frontend/README.md)
- [Firmware environments, build and upload](firmware/README.md)
- [Project documentation index](docs/README.md)
- [Contribution guide](CONTRIBUTING.md)

The REST API contract is maintained in [`backend/openapi.json`](backend/openapi.json). Firmware-to-
backend MQTT topics and payloads are defined in the
[AsyncAPI contract](docs/protocols/firmware-backend/firmware-backend.asyncapi.yaml).
