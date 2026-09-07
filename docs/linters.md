## Running Linters Locally

To avoid CI failures, run the corresponding linter locally before pushing your code or opening a PR:

### Backend (Python / FastAPI)
```bash
# Run from project root
flake8 .
```

### Frontend (React / TypeScript)
```bash
cd frontend
npm run lint
```

### Firmware (ESP32 / C++)
```bash
# Run from project root
cpplint --recursive firmware/
```