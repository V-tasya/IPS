// How the mock API behaves (src/mocks). Here so the Settings dialog can list them without loading
// the mocks themselves.
export const MOCK_SCENARIOS = [
  { id: 'default', label: 'Default' },
  { id: 'empty', label: 'Empty data' },
  { id: 'slow', label: 'Slow network' },
  { id: 'error', label: 'Server errors' }
] as const

export type MockScenario = (typeof MOCK_SCENARIOS)[number]['id']

export function isMockScenario(value: unknown): value is MockScenario {
  return MOCK_SCENARIOS.some((scenario) => scenario.id === value)
}
