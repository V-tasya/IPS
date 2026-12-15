# Backend

IPS API: FastAPI, async SQLAlchemy (asyncpg), Alembic, structlog and Postgres **18**. Python **3.13**, package manager **uv**. Run every command from `backend/`.

## Setup

```bash
cp .env.example .env
docker compose up --build
```

API: [http://localhost:8000](http://localhost:8000), docs: [http://localhost:8000/docs](http://localhost:8000/docs). The API creates missing tables when it starts (see [Database](#database)).

The Compose project is `ips`: containers `ips-api`, `ips-db` and `ips-mqtt`, volume `ips_pgdata`. Commands use the service names `api`, `db` and `mqtt` (`docker compose logs -f api`).

A volume created by an older Postgres major version does not start on 18. Wipe it once with `docker compose down -v`.

To run the API on the host with reload, keep only Postgres and the broker in Docker:

```bash
docker compose up -d db mqtt
uv sync
uv run ips
```

## Docker

| Command                                     | What it does                                            |
| ------------------------------------------- | ------------------------------------------------------- |
| `docker compose up --build`                 | Build the image, start Postgres, the broker and the API |
| `docker compose up -d`                      | Start in the background                                 |
| `docker compose up -d db mqtt`              | Start only Postgres and the broker (for `uv run ips`)   |
| `docker compose ps`                         | Container status, including health                      |
| `docker compose logs -f api`                | Follow API logs                                         |
| `docker compose restart api`                | Restart the API                                         |
| `docker compose stop`                       | Stop the containers                                     |
| `docker compose down`                       | Remove the containers, keep the data                    |
| `docker compose down -v`                    | Remove the containers and the database volume (wipe DB) |
| `docker compose exec api seed`              | Seed the test map, devices, networks and telemetry      |
| `docker compose exec db psql -U ips -d ips` | psql shell (user and database from `.env`)              |

## uv

| Command                                           | What it does                                    |
| ------------------------------------------------- | ----------------------------------------------- |
| `uv sync`                                         | Install dependencies from `uv.lock`             |
| `uv run ips`                                      | API on `0.0.0.0:8000` with reload               |
| `uv run export-openapi`                           | Write `openapi.json` without starting the API   |
| `uv run seed`                                     | Create missing tables and seed the test data    |
| `uv run alembic revision --autogenerate -m "..."` | New migration from model changes (not used yet) |
| `uv run alembic upgrade head`                     | Apply migrations                                |
| `uv run ruff check` / `uv run ruff format`        | Lint / format (config in `pyproject.toml`)      |
| `uv run pyright`                                  | Type check (config in `pyproject.toml`)         |
| `uv add <package>`                                | Add a dependency                                |

Host commands need Postgres running. The API does not start without a database.

## Tests

Run all tests from `backend/`:

```bash
uv run pytest
```

To run only the trilateration tests:

```bash
uv run pytest -q tests/domains/positioning/test_trilateration.py
```

## Editor

`.vscode/` (in the repo root and in `backend/`) sets Ruff as the Python formatter on save, 2-space indentation and `standard` type checking. Install the recommended extensions (Python, Ruff). The interpreter is `backend/.venv`. On macOS and Linux pick `backend/.venv/bin/python` once with **Python: Select Interpreter**.

## Environment variables

`.env` (template: `.env.example`) is read by the API and by Compose. A missing variable fails at startup.

| Variable                                            | Purpose                                                          |
| --------------------------------------------------- | ---------------------------------------------------------------- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Database credentials                                             |
| `POSTGRES_HOST`, `POSTGRES_PORT`                    | `localhost` for `uv run ips`. Compose sets `db:5432` for the API |
| `MQTT_BROKER_HOST`, `MQTT_BROKER_PORT`              | `localhost` for `uv run ips`. Compose sets `mqtt:1883`           |
| `LOG_LEVEL`                                         | `DEBUG`, `INFO`, `WARNING` or `ERROR`                            |
| `LOG_FORMAT`                                        | `console` (readable) or `json` (one object per line)             |
| `EXPORT_OPENAPI`                                    | Write `openapi.json` on startup (off in Compose)                 |
| `CORS_ORIGINS`                                      | Comma-separated allowed browser origins                          |

## OpenAPI

`openapi.json` is the contract for the frontend (`pnpm generate` in `frontend/`). Operation ids are endpoint function names, so `get_health` becomes `useGetHealth`. Docstrings on schemas and endpoints end up in the spec, so use `#` comments for backend-only notes. The exported file also contains the WebSocket messages (`ServerMessage`, `ClientMessage`), so the frontend gets their types.

## Health

`GET /api/health` checks every dependency (the database and the MQTT broker). It returns `200` when all are `ok` and `503` with the same body otherwise. The Compose healthcheck uses it.

## Map image

Every map has an image. `POST /api/maps` creates a map from `multipart/form-data` with `name` and `file`, and `PUT /api/maps/{id}/image` replaces the image with a new `file`. A file is a PNG, JPEG or SVG, up to 10 MB. The type comes from the file contents, not from the name.

The size in pixels comes from the file too. An SVG uses `width` and `height` when both are plain numbers or `px`, and `viewBox` otherwise. A file with neither is rejected.

The bytes are a `bytea` column on `map` and are not part of `MapResponse`. `GET /api/maps/{id}/image` returns the file, so the frontend uses that URL as the image source.

The column is left out of the other queries, so listing maps does not load the file.

### Heatmap display settings

Heatmap and scan-point display settings belong to a map. `GET /api/maps/{id}/heatmap-settings`
returns that map's settings, or defaults when none have been saved. `PUT` on the same path
replaces and saves the settings. The response includes `map_id`.

The settings are `opacity` and `intensity` (0–1), `radius_m` (1–15), `low_color`, `high_color`
and `scan_point_color` (`blue`, `violet`, `green`, `orange`, `red` or `slate`), and
`scan_point_size` (2–72). Defaults are 0.4, 0.5, 3 m, red, green, 4 and slate, respectively.

## Positioning

`PositioningService` computes a tag position on the map whose anchors the tag ranged: trilateration in 2D, then a Kalman filter. Only anchors pinned to a map count. When the ranged anchors are pinned to several maps, the tag's own map wins if it has some of them, otherwise the map with the most (`uwb_anchors_on_several_maps`). It reads its parameters from the first positioning config of the map (`parameters`, a JSON object) and falls back to a default for a missing or invalid value:

| Parameter                      | Default | Meaning                                                                         |
| ------------------------------ | ------- | ------------------------------------------------------------------------------- |
| `kalman_q`                     | 0.01    | Process noise. Lower smooths more                                               |
| `kalman_r`                     | 0.1     | Measurement noise, above 0. Higher smooths more                                 |
| `kalman_reset_seconds`         | 5       | Start the filter again after this long without a position                       |
| `max_trilateration_residual_m` | 2.0     | Drop a position whose largest weighted error is above this                      |
| `nlos_threshold_db`            | 6       | An anchor whose RSSI exceeds its first path power by more than this is blocked |
| `nlos_weight`                  | 0.3     | How much a blocked anchor counts, above 0 and up to 1                           |

Each placement has a height `z_m` and each tag a height `height_m`, both 0 m unless set. A measured distance is projected to the floor, `sqrt(d² − (z_anchor − height_m)²)`, before the trilateration. `PUT /api/devices/{id}/height` sets the height of a tag.

For the equations, solver constraints, Kalman model, parameter behavior and limitations, see
[Positioning Algorithms](../docs/backend/positioning-algorithms.md).

### Pinning devices to a map

A device is pinned to at most one map (`device.pinned_map_id`). `GET /api/devices?map_id=` lists the devices pinned to that map.

- An anchor remembers one placement per map. `PUT /api/devices/{id}/placements/{map_id}` sets it and pins the anchor there; `DELETE` forgets it and unpins the anchor when it was pinned there.
- `PUT /api/devices/{id}/pin` (`{"map_id": ...}`) pins a device, and an anchor needs a placement on that map. `DELETE /api/devices/{id}/pin` unpins it, and an anchor also loses its placement on that map. `DeviceResponse.placement` is the placement on the pinned map, `placements` all of them.
- A tag is pinned without a position. A scan it sends without a UWB position (Scan Wi-Fi) is saved with the map of the tag (`telemetry_message.map_id`), so `GET /api/wifi-networks?map_id=` lists its networks on that map. The heatmaps still use only scans with a tag position.
- `DELETE /api/devices/{id}` deletes a device with its telemetry, positions, placements, Wi-Fi readings and scan filter. A device that is still on is created again by its next message, without that history.
- A new map image of another size unpins every anchor of the map and drops their placements on it, because they no longer match the plan.

`POST /api/maps/{id}/wifi-scans/delete` with `{"ids": [...]}` deletes the Wi-Fi readings of those scans of the map (the `id` of `GET /api/maps/{id}/wifi-scans`). The tag positions stay, and ids of scans on other maps are skipped.

## Errors

Every error response has the same body:

```json
{ "code": "not_found", "message": "Device not found", "request_id": "5f0c2b8e...", "details": [] }
```

- `code` comes from `ErrorCode`. The frontend should branch on it, not on `message`.
- `details` is filled only for validation errors (`422`).
- `request_id` is also in the `X-Request-ID` header and in every log line of that request.

Domain code raises exceptions from `ips.errors.exceptions` and never deals with HTTP statuses: `InvalidRequestError` (400), `NotFoundError` (404), `ConflictError` (409), `ServiceUnavailableError` (503). Keyword arguments go to the log, not to the response:

```python
raise NotFoundError("Device not found", device_id=device_id)
```

Any other exception becomes a `500` with `code: internal_error`. The traceback goes only to the log.

## WebSocket

`/api/ws` pushes events to the browser. Every message is a JSON object with a `type` field, in `snake_case` like the REST API.

| From   | `type`          | Fields                                     | Meaning                                                 |
| ------ | --------------- | ------------------------------------------ | ------------------------------------------------------- |
| client | `subscribe`     | `id`, `topics`                             | Start receiving events of these topics                  |
| client | `unsubscribe`   | `id`, `topics`                             | Stop receiving them                                     |
| client | `ping`          | `id`                                       | The server answers `pong`                               |
| server | `connected`     | `connection_id`, `version`                 | First message after connecting                          |
| server | `subscriptions` | `request_id`, `topics`                     | All topics of the connection, after every (un)subscribe |
| server | `pong`          | `request_id`                               | Answer to `ping`                                        |
| server | `error`         | `request_id`, `code`, `message`, `details` | Invalid message. The connection stays open              |

`id` is optional and picked by the client (up to 64 characters). The reply to that message, an `error` included, carries it back as `request_id`, so the client can tell which message failed:

```json
{ "type": "subscribe", "id": "7", "topics": ["Tag"] }
{ "type": "error", "request_id": "7", "code": "validation_error", "message": "Message validation failed", "details": [...] }
```

Topics are matched exactly: a lowercase name with an optional id, such as `uwb:<map_id>` or `service`. A connection can have at most 50.

The server sends four independent events, one for each kind of data a device reports, plus `mqtt_message` for debugging:

| Topic                     | `type`          | Fields                                                  | Sent after                                                                                                  |
| ------------------------- | --------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `uwb:<map_id>`            | `uwb`           | `position` (`TagPositionResponse`)                      | `PositioningService` saves a tag position computed from UWB ranging (`telemetry/uwb-realtime`)              |
| `service`                 | `service`       | `telemetry` (`TelemetryMessageResponse`)                | `TelemetryService.record_service_message` saves a device's status and battery                               |
| `wifi_scans`              | `wifi_scan`     | `device_id`, `networks` (list of `WifiNetworkResponse`) | `WifiNetworkService.record_scans_telemetry` saves a tag's Wi-Fi scan (`telemetry/scan`)                     |
| `map_wifi_scans:<map_id>` | `map_wifi_scan` | `scan` (`WifiScanResponse`)                             | `PositioningService.record_uwb_scans` saves a Wi-Fi scan with a tag position on the map (`telemetry/uwb-scan`) |

The payloads are the REST response models, so the frontend puts them into the same cache as the REST answers (`GET /api/maps/{id}/tag-positions`, `GET /api/devices/{id}/telemetry?type=service`, `GET /api/wifi-networks` and `GET /api/maps/{id}/wifi-scans`). An event does not repeat its topic. Nothing is replayed: after a reconnect the client reads the current state over REST. A UWB telemetry message itself is not published (`record_uwb_message`), only the position computed from it. A scan with no networks still sends `wifi_scan` with an empty list, so a dashboard waiting for a scan it started knows it finished. Only a `uwb-scan` whose UWB ranging gives a position becomes a `map_wifi_scan`, one per map it has a position on: a `telemetry/scan` has no position, so it is never a heatmap point.

`mqtt_message` on `mqtt` is the raw stream for the frontend's debug panel, not data to store: `MqttListener` sends every message it gets from the broker, valid or not, after handling it. It carries `mqtt_topic`, `payload` (the parsed JSON, or the text when it is not JSON), `received_at`, `result` (`handled`, `unknown_topic`, `invalid` or `failed`) and `error`. A `handled` message that lost some readings lists them in `error`. Nothing is sent while no one subscribes.

`TagPositionResponse.anchors` lists the anchors the tag ranged at `measured_at` (`distance_m`, `rssi_dbm`, `fpp_dbm`), so the dashboard can show why a position landed where it did. It is empty for a position added over REST.

### Telemetry from devices

`MqttListener` validates a payload against `src/ips/realtime/mqtt/schemas.py` before a handler sees it, and logs every message (`mqtt_message_received` with the topic and size at `INFO`, the payload at `DEBUG`).

- **Time.** `ts` is milliseconds since the epoch. A device without a synced clock sends milliseconds since boot, or `0` when it shuts down. A `ts` before 2023-11-14 or more than 5 minutes ahead of the server is replaced with the time the backend received the message (`telemetry_ts_replaced`), so that state does not sort into 1970.
- **Partly invalid lists.** An invalid anchor in `anc` or an invalid network in a scan is dropped (`mqtt_message_items_skipped`) and the rest of the payload is kept. The payload is rejected only when such a list has no valid item.

### Commands to tags

Two endpoints send MQTT messages to a tag (topics in `docs/schemas/mqtt-firmware-backend.asyncapi.yaml`). Both answer `503` when the broker is unavailable.

| Endpoint                                   | MQTT                                                  | Effect                                                                                       |
| ------------------------------------------ | ----------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `POST /api/devices/{id}/scan` (`202`)      | `{}` on `ips/v1/tag/{mac}/cmd/scan`, not retained     | The tag scans and answers on `telemetry/scan`, which ends as a `wifi_scan` event |
| `PUT /api/devices/{id}/scan-config`        | `{"net": [...]}` on `ips/v1/tag/{mac}/config/scan`, retained | The tag scans only these networks. `[]` removes the filter. Saved per tag in `tag_scan_network` |

`PUT` checks the broker before saving, so a `503` leaves the previous selection. `GET /api/devices/{id}/scan-config` returns it. The configuration is sent once per `PUT`. The broker keeps it as the retained message of the topic and delivers it every time the tag subscribes, so a tag gets it again after each reconnect. The broker runs without persistence, so a broker restart drops it until the next `PUT`.

An event is a `ServerMessageBase` subclass with a unique `type`, in `src/ips/domains/<name>/messages.py`, next to a function or constant for its topic. Nothing else has to be registered: the OpenAPI export imports every `messages.py` (like Alembic imports `models.py`), adds the event to `ServerMessage`, and the frontend gets its type. Two messages with the same `type` make the export fail.

```python
def uwb_topic(map_id: UUID) -> str:
  return f"uwb:{map_id}"


class UwbMessage(ServerMessageBase):
  type: Literal["uwb"] = "uwb"
  position: TagPositionResponse
```

To push it, a service takes the hub in its constructor (its dependency passes `WebSocketHubDep`, code outside HTTP passes the one from the lifespan) and publishes after the commit. `publish` never waits for clients:

```python
await self.session.commit()
response = TagPositionResponse.model_validate(position)
self.hub.publish(uwb_topic(map_id), UwbMessage(position=response))
```

Every close sent by the server has a short reason, which the browser exposes as `CloseEvent.reason`:

| Close code | Reason                           | When                                                             |
| ---------- | -------------------------------- | ---------------------------------------------------------------- |
| `1003`     | `Only text frames are supported` | Binary frame                                                     |
| `1008`     | `Origin not allowed`             | `Origin` not in `CORS_ORIGINS`. The connection is never accepted |
| `1011`     | `Internal server error`          | Unhandled server error. The traceback goes to the log            |
| `1012`     |                                  | Server restart (sent by uvicorn)                                 |
| `1013`     | `Send queue is full`             | The client reads too slowly and its queue (256 messages) is full |

- Do not use `SessionDep` in a WebSocket endpoint: it would hold one session for the whole connection. Open `async with database.session()` per message.
- The hub lives in the memory of the API process, so there has to be exactly one.

To try it, open the frontend (an allowed origin) and run in the browser console:

```js
const ws = new WebSocket('ws://localhost:8000/api/ws')
ws.onmessage = (event) => console.log(JSON.parse(event.data))
ws.onclose = (event) => console.log('closed', event.code, event.reason)
ws.onopen = () => ws.send(JSON.stringify({ type: 'subscribe', id: '1', topics: ['service'] }))
```

## Logging

Events are `snake_case` names with data in fields:

```python
log = structlog.get_logger(__name__)
log.info("device_created", device_id=device.id)
```

| Level     | Use for                                                                                     |
| --------- | ------------------------------------------------------------------------------------------- |
| `DEBUG`   | 4xx, `/api/health` requests                                                                 |
| `INFO`    | One `http_request` line per request, WebSocket connect and disconnect, startup and shutdown |
| `WARNING` | Degraded but working, for example a failed health check                                     |
| `ERROR`   | 5xx, unhandled exceptions                                                                   |

## Database

- Endpoints get a session with `SessionDep`. Code outside HTTP uses `async with database.session() as session:`.
- Repositories query, `add` and `flush`, but never `commit`. The service commits once at the end of a use case. Anything not committed is rolled back.
- Repositories turn expected `IntegrityError`s (unique violations) into `ConflictError`.
- Async sessions cannot lazy-load. Load relationships explicitly with `selectinload`. On a new object, set the relationship (for example `placements=[]`) before reading it after a flush.
- Every table gets `created_at` and `updated_at` from `Base`. `updated_at` changes on updates made through SQLAlchemy.
- Primary keys are UUID v7 generated by Postgres (`uuidv7()`, new in 18): `id: Mapped[UuidPk]`.
- Every `Mapped[datetime]` is a `timestamptz`.
- Enums are a `StrEnum` in `models.py` and a native Postgres type: `mapped_column(pg_enum(DeviceType, "device_type"))`. The database stores the values (`tag`), not the member names.
- Models are picked up from every `src/ips/domains/<name>/models.py`.

There are no migrations yet. At startup the API runs `create_all`, which adds missing tables and enum types but never changes existing ones. After changing a model, wipe the database and start again:

```bash
docker compose down -v
docker compose up --build
```

Alembic is set up with an empty `0001_baseline`. Once the schema settles, one `alembic revision --autogenerate` creates the first real migration, and `create_tables` goes away.

## Structure

```text
src/ips/
├── main.py      # app factory, lifespan, entry points
├── router.py    # mounts domain routers under /api
├── openapi.py   # spec export
├── core/        # settings, logging, request middleware
├── errors/      # error codes, exceptions, handlers
├── db/          # Base, Database, session dependencies, migrations, seeds
├── realtime/    # transports that push or receive live data
│   ├── mqtt/    # broker client, listener and handlers, payload schemas, publisher to tags
│   └── ws/      # /api/ws: hub, message schemas, protocol
└── domains/     # one package per domain
    ├── health/     # GET /api/health
    ├── maps/       # floor maps with their image, positioning configs
    ├── devices/    # tags and anchors, registration, anchor placements, pinning to a map
    ├── telemetry/  # messages from devices and the device state they carry
    ├── positioning/  # tag positions, Wi-Fi scans and UWB measurements, served under /maps
    └── wifi_networks/  # access points, Wi-Fi measurements, scan commands and scan filters of tags
```

## Adding a domain

Create `src/ips/domains/<name>/` and include its router in `src/ips/router.py`. `health` is the smallest example, `maps` the simplest one with a table.

| File              | Contents                                                        |
| ----------------- | --------------------------------------------------------------- |
| `models.py`       | SQLAlchemy models inheriting from `ips.db.base.Base`            |
| `repository.py`   | Queries on an `AsyncSession`, no commits                        |
| `service.py`      | Use cases. Commits and raises `AppError` subclasses             |
| `schemas.py`      | Pydantic request and response models                            |
| `messages.py`     | Optional. WebSocket events, subclasses of `ServerMessageBase`   |
| `dependencies.py` | `get_<name>_service` and an alias such as `DeviceServiceDep`    |
| `router.py`       | `APIRouter(prefix="/<name>", tags=["<name>"])`, thin endpoints  |
| `errors.py`       | Optional, for example `DeviceNotFoundError(NotFoundError)`      |
