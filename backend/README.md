# Backend

IPS API: FastAPI, async SQLAlchemy (asyncpg), Alembic, structlog and Postgres. Python **3.13**, package manager **uv**. Run every command from `backend/`.

## Setup

```bash
cp .env.example .env
docker compose up --build
```

API: [http://localhost:8000](http://localhost:8000), docs: [http://localhost:8000/docs](http://localhost:8000/docs). The API container applies migrations before it starts.

The Compose project is `ips`: containers `ips-api` and `ips-db`, volume `ips_pgdata`. Commands use the service names `api` and `db` (`docker compose logs -f api`).

To run the API on the host with reload, keep only Postgres in Docker:

```bash
docker compose up -d db
uv sync
uv run ips
```

## Docker

| Command                                     | What it does                                            |
| ------------------------------------------- | ------------------------------------------------------- |
| `docker compose up --build`                 | Build the image, start Postgres and the API             |
| `docker compose up -d`                      | Start in the background                                 |
| `docker compose up -d db`                   | Start only Postgres (for `uv run ips`)                  |
| `docker compose ps`                         | Container status, including health                      |
| `docker compose logs -f api`                | Follow API logs                                         |
| `docker compose restart api`                | Restart the API                                         |
| `docker compose stop`                       | Stop the containers                                     |
| `docker compose down`                       | Remove the containers, keep the data                    |
| `docker compose down -v`                    | Remove the containers and the database volume (wipe DB) |
| `docker compose exec db psql -U ips -d ips` | psql shell (user and database from `.env`)              |

## uv

| Command                                           | What it does                                    |
| ------------------------------------------------- | ----------------------------------------------- |
| `uv sync`                                         | Install dependencies from `uv.lock`             |
| `uv run ips`                                      | API on `0.0.0.0:8000` with reload               |
| `uv run export-openapi`                           | Write `openapi.json` without starting the API   |
| `uv run alembic revision --autogenerate -m "..."` | New migration from model changes                |
| `uv run alembic upgrade head`                     | Apply migrations                                |
| `uv run ruff check` / `uv run ruff format`        | Lint / format (config in `pyproject.toml`)      |
| `uv run pyright`                                  | Type check (config in `pyproject.toml`)         |
| `uv add <package>`                                | Add a dependency                                |

Host commands need Postgres running. The API does not start without a database.

## Editor

`.vscode/` (in the repo root and in `backend/`) sets Ruff as the Python formatter on save, 2-space indentation and `standard` type checking. Install the recommended extensions (Python, Ruff). The interpreter is `backend/.venv`. On macOS and Linux pick `backend/.venv/bin/python` once with **Python: Select Interpreter**.

## Environment variables

`.env` (template: `.env.example`) is read by the API and by Compose. A missing variable fails at startup.

| Variable                                            | Purpose                                                          |
| --------------------------------------------------- | ---------------------------------------------------------------- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Database credentials                                             |
| `POSTGRES_HOST`, `POSTGRES_PORT`                    | `localhost` for `uv run ips`. Compose sets `db:5432` for the API |
| `LOG_LEVEL`                                         | `DEBUG`, `INFO`, `WARNING` or `ERROR`                            |
| `LOG_FORMAT`                                        | `console` (readable) or `json` (one object per line)             |
| `EXPORT_OPENAPI`                                    | Write `openapi.json` on startup (off in Compose)                 |
| `CORS_ORIGINS`                                      | Comma-separated allowed browser origins                          |

## OpenAPI

`openapi.json` is the contract for the frontend (`pnpm generate` in `frontend/`). Operation ids are endpoint function names, so `get_health` becomes `useGetHealth`. Docstrings on schemas and endpoints end up in the spec, so use `#` comments for backend-only notes.
## Health

`GET /api/health` pings every dependency (currently the database). It returns `200` when all are `ok` and `503` with the same body otherwise. The Compose healthcheck uses it.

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

## Logging

Events are `snake_case` names with data in fields:

```python
log = structlog.get_logger(__name__)
log.info("device_created", device_id=device.id)
```

| Level     | Use for                                                        |
| --------- | -------------------------------------------------------------- |
| `DEBUG`   | 4xx, `/api/health` requests                                    |
| `INFO`    | One `http_request` line per request, startup and shutdown      |
| `WARNING` | Degraded but working, for example a failed health check        |
| `ERROR`   | 5xx, unhandled exceptions                                      |

## Database

- Endpoints get a session with `SessionDep`. Code outside HTTP uses `async with database.session() as session:`.
- Repositories query, `add` and `flush`, but never `commit`. The service commits once at the end of a use case. Anything not committed is rolled back.
- Repositories turn expected `IntegrityError`s (unique violations) into `ConflictError`.
- Async sessions cannot lazy-load. Load relationships explicitly with `selectinload`.
- Every table gets `created_at` and `updated_at` from `Base`. `updated_at` changes on updates made through SQLAlchemy.
- Alembic picks up models from every `src/ips/domains/<name>/models.py`. Review a generated migration before applying it.

## Structure

```text
src/ips/
├── main.py      # app factory, lifespan, entry points
├── router.py    # mounts domain routers under /api
├── openapi.py   # spec export
├── core/        # settings, logging, request middleware
├── errors/      # error codes, exceptions, handlers
├── db/          # Base, Database, session dependencies, migrations
└── domains/     # one package per domain
```

## Adding a domain

Create `src/ips/domains/<name>/` and include its router in `src/ips/router.py`. `health` is the smallest example.

| File              | Contents                                                        |
| ----------------- | --------------------------------------------------------------- |
| `models.py`       | SQLAlchemy models inheriting from `ips.db.base.Base`            |
| `repository.py`   | Queries on an `AsyncSession`, no commits                        |
| `service.py`      | Use cases. Commits and raises `AppError` subclasses             |
| `schemas.py`      | Pydantic request and response models                            |
| `dependencies.py` | `get_<name>_service` and an alias such as `DeviceServiceDep`    |
| `router.py`       | `APIRouter(prefix="/<name>", tags=["<name>"])`, thin endpoints  |
| `errors.py`       | Optional, for example `DeviceNotFoundError(NotFoundError)`      |
