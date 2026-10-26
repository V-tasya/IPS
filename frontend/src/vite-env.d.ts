/// <reference types="vite/client" />

// Client-side env types. Vite inlines only `VITE_*` keys into the bundle.
// Server-only vars such as `API_PROXY_TARGET` belong in `.env` / `vite.config.ts`.
interface ImportMetaEnv {
  readonly VITE_API_URL: string
  readonly VITE_API_MOCKS: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
