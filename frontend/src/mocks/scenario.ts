import { isMockScenario, type MockScenario } from '@/lib/mock-scenarios'
import { useSettingsStore } from '@/stores/ui/settings-store'

// Picked in the Settings dialog, or for one page with ?mock= in the address. Read once, when the
// worker starts, so a change takes a reload.
function readScenario(): MockScenario {
  const fromAddress = new URLSearchParams(window.location.search).get('mock')
  return isMockScenario(fromAddress) ? fromAddress : useSettingsStore.getState().mockScenario
}

export const scenario = readScenario()

export const LATENCY_MS = scenario === 'slow' ? 2_500 : 150
