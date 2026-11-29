# Backend

FastAPI, async SQLAlchemy (asyncpg), Postgres 18, structlog, FastMQTT. Python 3.13, package manager `uv`. Run every command from `backend/`.

`backend/README.md` is the reference for setup, commands, environment, error responses, the WebSocket protocol, logging, database rules and the structure of a domain. Read the section you need before changing that part. This file lists the rules that are easy to break.

## Commands

- `docker compose up -d db mqtt`, then `uv run ips`: API with reload on `:8000`, docs on `/docs`. `docker compose up --build` runs everything in containers.
- `uv run ruff check`, `uv run ruff format`, `uv run pyright`: the CI checks.
- `uv run export-openapi`: writes `openapi.json`. Run it after any change to routes, schemas, errors or WebSocket messages, and commit the file. The frontend generates its client from it.
- `uv run pytest`: tests in `tests/`, laid out like `src/ips/`. CI does not run them, so run them before calling work done. Check API changes also by running the API and calling the endpoints.
- A new setting in `core/config.py` without a default goes to `.env.example` and to `api.environment` in `deploy/docker-compose.yml` (plus `deploy/.env.example` when it differs per server). Otherwise the next deploy fails to start.

## Code style

- Ruff: 2-space indentation, line width 100, rules in `pyproject.toml`. Pyright in `standard` mode.
- Modern typing: `X | None`, `list[str]`, `Annotated` aliases for dependencies (`DeviceServiceDep`) and constrained fields (`MapName`, `Coordinate`).
- Docstrings on schemas, routers and messages end up in `openapi.json` and the generated frontend client. Use `#` comments for backend-only notes.
- Logging is `log = structlog.get_logger(__name__)` with `snake_case` events and data in fields: `log.info("device_created", device_id=device.id)`. No `print`.

## A domain

`src/ips/domains/<name>/`, see "Adding a domain" in the README. `devices` is the fullest example, `health` the smallest.

- **`router.py`** is thin: parse, call the service, return a response model. `status_code=201` on create, `204` on delete. The operation id is the function name and becomes the frontend hook name (`list_devices` → `useListDevices`), so renaming an endpoint function breaks the frontend.
- **`service.py`** holds the use cases, commits once at the end and returns Pydantic responses (`DeviceResponse.model_validate(device)`).
- **`repository.py`** queries, `add`s and `flush`es, never commits. An expected `IntegrityError` becomes a `ConflictError`.
- **`errors.py`** has one class per domain error, a subclass of `NotFoundError`, `InvalidRequestError` or `ConflictError` from `ips.errors.exceptions`, with a fixed English message. Keyword arguments only go to the log. Domain code never raises `HTTPException` or picks status codes. A new or changed message must also change `frontend/src/mocks/http/errors.ts`.
- **`schemas.py`**: `<Name>Create`, `<Name>Update` (PATCH: apply `model_dump(exclude_unset=True)`, and extend `PatchBody` from `maps/schemas.py` when no field can be cleared, so `null` gives a 422) and `<Name>Response` with `from_attributes=True`. Put limits in `Field(...)`: the frontend validates with the Zod schemas generated from them.
- **`messages.py`** (optional): WebSocket events as `ServerMessageBase` subclasses with a unique `type`.
- A new router is included in `src/ips/router.py`. Models and messages are discovered without registration.

## Database

- No migrations yet. The API runs `create_all` at startup, which never alters existing tables. After changing a model, wipe the database with `docker compose down -v`. Do not write Alembic migrations unless asked. Production deletes its database on every deploy for the same reason (`deploy/deploy.sh`).
- Async sessions cannot lazy-load: load relationships with `selectinload`, and set them on a new object before reading them after a flush (`Device(..., placement=None)`).
- Primary keys are `id: Mapped[UuidPk]` (UUID v7 from Postgres). Every `Mapped[datetime]` is a `timestamptz`. Enums are a `StrEnum` stored with `pg_enum(...)`.
- Large columns that lists must not load are `deferred`, like `Map.image`.

## WebSocket

- MQTT lives in `src/ips/realtime/mqtt/` (client, listener and handlers, payload schemas, `MqttPublisher`), not in `domains/`: it is a transport, like `realtime/ws/`. Handlers turn a payload into one domain call; the domain services save. Outgoing topics are built in `topics.py`. A service that sends to a tag takes `MqttPublisher` (`MqttPublisherDep`) and checks `is_connected` before saving anything the message depends on.
- `/api/ws`, protocol in `src/ips/realtime/ws/`. Publish with `hub.publish(topic, message)` only after the commit.
- Topics match `^[a-z][a-z0-9_]*(:[A-Za-z0-9_-]+)?$`, at most 50 per connection.
- Never use `SessionDep` in a WebSocket endpoint. Open `async with database.session()` per message.
- Four independent events: `uwb` on `uwb:<map_id>` (a tag position, from `PositioningService`), `service` on `service` (status and battery, from `TelemetryService.record_service_message`), `wifi_scan` on `wifi_scans` (a tag's scan, from `WifiNetworkService.record_scans_telemetry`) and `map_wifi_scan` on `map_wifi_scans:<map_id>` (a heatmap point, a scan with a tag position, from `PositioningService.record_uwb_scans`). Do not merge them or publish one from the other. Separately, `MqttListener` sends every raw MQTT message as `mqtt_message` on `mqtt` for the debug panel. Their payloads are the REST response models; keep them that way, the frontend writes them into its REST cache.
- A service that publishes takes the hub in its constructor: its dependency passes `WebSocketHubDep`, code outside HTTP (MQTT) the hub from the lifespan.
