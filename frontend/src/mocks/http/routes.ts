import { apiUrl } from '@/env'

// A path of the API as an MSW route, on the origin the app calls: VITE_API_URL, or this page's own
// when it is empty. A wildcard origin would also catch Vite's modules under /src/api/.
// Path parameters use the backend's names (`:map_id`), so they match the generated Zod schemas.
export function api(path: string) {
  return new URL(apiUrl(`/api${path}`), window.location.origin).href
}
