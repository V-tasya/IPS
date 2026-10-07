## Running Linters Locally

To avoid CI failures, run the corresponding linter locally before pushing your code or opening a PR:

### Backend (Python / FastAPI)
```bash
cd backend
uv run ruff check
uv run ruff format --check
uv run pyright
```

### Frontend (React / TypeScript)
```bash
cd frontend
pnpm generate
pnpm lint
pnpm fmt:check
pnpm build
```

### Firmware (ESP32 / C++)
```bash
# Run from project root
cpplint --recursive firmware/
```