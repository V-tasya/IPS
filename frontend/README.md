# Frontend

IPS web app: React 19, TypeScript, and Vite. UI is Tailwind CSS v4 and Shadcn UI. Routing is TanStack Router. API calls go through Axios and TanStack Query.

Requires **Node 24** and **pnpm** (`packageManager` in `package.json`).

## Setup

```bash
cp .env.example .env
pnpm install
pnpm dev
```

Dev server: [http://localhost:5173](http://localhost:5173).

## Environment variables

`.env` is the source of truth (template: `.env.example`). There are no fallbacks in code.

| Variable           | Where it runs                | Purpose                                                      |
| ------------------ | ---------------------------- | ------------------------------------------------------------ |
| `VITE_API_URL`     | browser (`import.meta.env`)  | Axios client base URL                                        |
| `API_PROXY_TARGET` | Vite only (`vite.config.ts`) | backend host that the proxy forwards to in `dev` / `preview` |

The `VITE_` prefix is required for Vite to inline the value into the bundle. `API_PROXY_TARGET` intentionally has no prefix so it never reaches the client.

When `VITE_API_URL` is a relative path (e.g. `/api`), Vite proxies it to `API_PROXY_TARGET`. A full URL disables the proxy.

Client env types live in `src/vite-env.d.ts`. That file is not the values — it only tells TypeScript about `import.meta.env.VITE_API_URL`. Add new browser-visible variables to both `.env.example` and that file.

## Scripts

Run from `frontend/`:

| Script           | Command                | What it does                                 |
| ---------------- | ---------------------- | -------------------------------------------- |
| `pnpm dev`       | `vite`                 | dev server with HMR                          |
| `pnpm build`     | `tsc -b && vite build` | typecheck, then production bundle in `dist/` |
| `pnpm preview`   | `vite preview`         | serve `dist/` locally (same proxy as `dev`)  |
| `pnpm generate`  | `orval`                | API client + Zod from the OpenAPI spec       |
| `pnpm lint`      | `oxlint`               | lint                                         |
| `pnpm fmt`       | `oxfmt`                | format files                                 |
| `pnpm fmt:check` | `oxfmt --check`        | check formatting without writing (CI)        |

`pnpm generate` needs an OpenAPI spec (`ORVAL_SPEC` or `../backend/openapi.json`). Output goes to `src/api/generated/` and should not be edited by hand. It is not committed, so run `pnpm generate` after cloning and whenever the spec changes.

## Lint and format

- **Oxlint** — `.oxlintrc.json`. `pnpm lint`
- **Oxfmt** — `.oxfmtrc.json`. `pnpm fmt` / `pnpm fmt:check`
- Both run only inside `frontend/`. In VS Code, Oxc format-on-save applies to JS/TS/CSS/HTML in this package, not to the rest of the repo.

Ignored by lint and format:

- `src/components/ui/` — Shadcn components, leave them as generated
- `src/api/generated/` — Orval codegen
- `src/routeTree.gen.ts` — TanStack Router codegen (committed, do not edit)

## Structure

```text
frontend/
├── public/                 # static files
├── src/
│   ├── api/                # HTTP client
│   │   ├── client.ts       # Axios + Orval mutator
│   │   ├── generated/      # generated client
│   │   └── index.ts
│   ├── components/
│   │   ├── custom/         # app components
│   │   └── ui/             # Shadcn
│   ├── hooks/
│   │   ├── data/           # data hooks
│   │   └── ui/             # UI hooks
│   ├── lib/                # helpers
│   ├── routes/             # file-based routes
│   │   ├── __root.tsx      # root layout
│   │   └── index.tsx       # home page
│   ├── stores/
│   │   ├── data/           # domain state
│   │   └── ui/             # UI state
│   ├── main.tsx            # app bootstrap
│   ├── router.tsx          # router instance
│   ├── routeTree.gen.ts    # generated route tree
│   ├── index.css           # global styles
│   └── vite-env.d.ts       # client env types
├── orval.config.ts
├── vite.config.ts          # Vite config
├── Dockerfile              # production image
└── nginx.conf              # SPA server
```

The `@/` alias points at `src/`.

Add new pages as files in `src/routes/` — the Vite plugin updates `routeTree.gen.ts`.

Docker image: `docker build -t ips-frontend .` in this directory. Nginx serves `dist/` as an SPA.
