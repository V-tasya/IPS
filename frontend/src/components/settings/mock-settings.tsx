import { SettingRow } from '@/components/settings/setting-controls'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { env } from '@/env'
import { isMockScenario, MOCK_SCENARIOS } from '@/lib/mock-scenarios'
import { useSettingsStore } from '@/stores/ui/settings-store'

// The mock API reads its scenario when it starts, so a new one takes a reload. A ?mock= in the
// address would win over the setting, so it goes.
function reloadWithScenario() {
  const url = new URL(window.location.href)
  url.searchParams.delete('mock')
  window.location.replace(url)
}

// Only on the dev server with VITE_API_MOCKS=true, where the mock API runs.
export function MockSettings() {
  const mockScenario = useSettingsStore((state) => state.mockScenario)
  const setMockScenario = useSettingsStore((state) => state.setMockScenario)

  if (!import.meta.env.DEV || !env.apiMocks) {
    return null
  }

  return (
    <SettingRow label="Mock API scenario" htmlFor="settings-mock-scenario">
      <Select
        value={mockScenario}
        onValueChange={(value) => {
          if (isMockScenario(value)) {
            setMockScenario(value)
            reloadWithScenario()
          }
        }}
      >
        <SelectTrigger id="settings-mock-scenario" className="w-full cursor-pointer sm:w-52">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" side="bottom" align="end">
          {MOCK_SCENARIOS.map((scenario) => (
            <SelectItem key={scenario.id} value={scenario.id} className="cursor-pointer">
              {scenario.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingRow>
  )
}
