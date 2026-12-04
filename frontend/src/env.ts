// The only place that reads import.meta.env. Values are checked once, when the app loads.

function read(name: keyof ImportMetaEnv) {
  const value: string | undefined = import.meta.env[name]
  if (value === undefined) {
    throw new Error(`Missing ${name}. Copy .env.example to .env`)
  }
  return value.trim()
}

// Empty means the API is on the same origin as the app, behind the Vite proxy or nginx.
function readApiUrl() {
  const value = read('VITE_API_URL').replace(/\/+$/, '')
  if (value !== '' && !isHttpUrl(value)) {
    throw new Error('VITE_API_URL must be empty or an origin such as http://localhost:8000')
  }
  return value
}

// URL.canParse needs Safari 17, the build targets Safari 16.4.
function isHttpUrl(value: string) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

function readFlag(name: keyof ImportMetaEnv) {
  const value = read(name)
  if (value !== 'true' && value !== 'false') {
    throw new Error(`${name} must be true or false`)
  }
  return value === 'true'
}

export const env = {
  apiUrl: readApiUrl(),
  apiMocks: readFlag('VITE_API_MOCKS')
}

// The address of an API path such as '/api/maps'. Relative when the API is on the same origin.
export function apiUrl(path: string) {
  return `${env.apiUrl}${path}`
}

// The WebSocket of the API, on the API origin or on this one.
export function websocketUrl() {
  const url = new URL(apiUrl('/api/ws'), window.location.origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}
