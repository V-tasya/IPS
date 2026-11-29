# IPS

Indoor positioning system. ESP32-S3 tags range the anchors over UWB and scan Wi-Fi, publish the results over MQTT, the backend stores them and serves maps, devices, positions and measurements, and the frontend shows them on a floor plan with Wi-Fi heatmaps.

## Layout

| Path        | What                                                                    | Instructions                                               |
| ----------- | ----------------------------------------------------------------------- | ---------------------------------------------------------- |
| `firmware/` | PlatformIO, Arduino on ESP32-S3: `tag/`, `anchor/`, `common/`           | `firmware/README.md`                                       |
| `backend/`  | FastAPI, async SQLAlchemy, Postgres 18, MQTT client, WebSocket          | `backend/.claude/CLAUDE.md`, `backend/README.md`           |
| `frontend/` | React 19 dashboard: map in Konva, Orval client, MSW mocks               | `frontend/.claude/CLAUDE.md`, `frontend/README.md`         |
| `docs/`     | `workflow.md` (git), `linters.md`, MQTT contract and its JSON schemas   |                                                            |
| `deploy/`   | Production Compose stack on the VPS (Caddy in front), `deploy.sh`       |                                                            |

The READMEs of `backend/` and `frontend/` are detailed and current. Read the relevant sections before changing an area, and update them in the same change when behavior they describe changes. `docs/architecture/overview.md` is empty; do not rely on it.

## How the parts connect

- **Firmware → backend (MQTT):** the contract is `docs/schemas/mqtt-firmware-backend.asyncapi.yaml` (AsyncAPI) with payload schemas in `docs/schemas/`. The backend validates payloads with `backend/src/ips/realtime/mqtt/schemas.py`. A payload change touches the firmware, those schemas and the docs together.
- **Backend → frontend (REST and WebSocket):** the contract is `backend/openapi.json`, committed and written by `uv run export-openapi`. It also holds the WebSocket message types (`ServerMessage`, `ClientMessage`). The frontend generates its client from it with `pnpm generate` (Orval, output not committed). An API change means: backend code, export `openapi.json`, `pnpm generate`, then the frontend code and its MSW mock handler.
- **Error messages are shared:** the frontend mocks repeat the status, `code` and `message` of `backend/src/ips/domains/*/errors.py` in `frontend/src/mocks/http/errors.ts`.
- **Production:** deploys run by hand: the Deploy workflow (`.github/workflows/deploy.yml`, Run workflow in GitHub Actions) takes a commit of `master`, the newest when left empty, and runs `deploy/deploy.sh` on the VPS over SSH. A merge does not deploy. Settings live in `/opt/ips/.env` on the server (template `deploy/.env.example`). Every deploy starts on an empty database. Caddy puts one shared login in front of the site, the API and the WebSocket; MQTT on port 1883 is outside it.
- **Units:** positions are meters from the top-left corner of a map (`x_m`, `y_m`). Ids are UUIDs. JSON fields and query parameters are `snake_case` on both sides.

## Git workflow

Full guide: `docs/workflow.md`.

- One task = one branch = one PR. Branch: `{type}/issue-{n}-{two-three-words}`, type `feature`, `bugfix`, `refactor`, `docs`, `test` or `ci`.
- Commit: `<type>: <description>`, lowercase, imperative, no period. Types `feat`, `fix`, `refactor`, `docs`, `style`, `test`, `chore`.
- PR title `[issue-<n>] <type>: <description>` and `Closes #<n>` in the body (template `.github/pr-template.md`). CI fails without either. Squash merge into `master`. Dependent PRs are stacked with `gh stack`.
- Do not commit, push or open PRs unless asked.
- Do not change `.github/workflows/` unless the task is about CI.

## Checks

CI (`.github/workflows/pr-validation.yml`) runs only for the parts a PR changes. Run the same before calling work done:

| Part       | From         | Commands                                                                 |
| ---------- | ------------ | ------------------------------------------------------------------------ |
| backend    | `backend/`   | `uv run ruff check`, `uv run ruff format --check`, `uv run pyright`, `uv run pytest` (local only, not in CI) |
| frontend   | `frontend/`  | `pnpm generate`, `pnpm lint`, `pnpm fmt:check`, `pnpm build`             |
| firmware   | `firmware/`  | `pio check`, `pio build` (`docs/linters.md` still names cpplint; CI uses PlatformIO) |

## Conventions

- English in code, comments, docs and commit messages.
- 2-space indentation and a line width of 100 in Python and TypeScript. LF line endings (`.gitattributes`).
- Comment only a non-obvious why. No comments that restate the code, no commented-out code.
- Match the surrounding code: naming, file layout and how much it comments.

## Keeping these instructions current

When a change makes this file, `backend/.claude/CLAUDE.md` or `frontend/.claude/CLAUDE.md` wrong or incomplete, update the file in the same change, without being asked. That covers a file, directory, command, script or helper they name that moved, was renamed or is gone, a convention that was added, changed or dropped, and a new library or part of the stack. Write only lasting facts that matter for later work: no task notes, no history, nothing the code shows at a glance. Keep each file under 200 lines, and say in your summary what you changed in it.

## Local environment

- A `pnpm dev` on port 5173 and the backend Compose stack may already be running for the developer. Do not stop or restart them. For your own checks start a separate server, e.g. `pnpm dev --port 5199`, and stop it when done.
