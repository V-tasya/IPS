import { useQueryClient } from '@tanstack/react-query'

import {
  getListPositioningConfigsQueryKey,
  useListPositioningConfigs,
  useUpdatePositioningConfig
} from '@/api/generated/maps/maps'
import { SettingRow, SettingSection, SettingSlider } from '@/components/settings/setting-controls'
import { useActiveMap } from '@/hooks/api/use-maps'

function parameter(parameters: unknown, name: string, fallback: number) {
  if (typeof parameters !== 'object' || parameters === null) {
    return fallback
  }
  const value = (parameters as Record<string, unknown>)[name]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export function PositioningSettings() {
  const queryClient = useQueryClient()
  const { map } = useActiveMap()
  const configs = useListPositioningConfigs(map?.id ?? '', {
    query: { enabled: map !== null }
  })
  const config = configs.data?.[0]
  const updateConfig = useUpdatePositioningConfig({
    mutation: {
      onSuccess: () => {
        if (map) {
          void queryClient.invalidateQueries({
            queryKey: getListPositioningConfigsQueryKey(map.id)
          })
        }
      }
    }
  })

  if (!map || !config) {
    return null
  }

  const updateParameter = (name: string, value: number) => {
    updateConfig.mutate({
      mapId: map.id,
      configId: config.id,
      data: {
        parameters: {
          ...config.parameters,
          [name]: value
        }
      }
    })
  }

  const q = parameter(config.parameters, 'kalman_q', 0.01)
  const r = parameter(config.parameters, 'kalman_r', 0.1)
  const resetSeconds = parameter(config.parameters, 'kalman_reset_seconds', 5)

  return (
    <SettingSection title="Positioning" description="Kalman filtering for the active map.">
      <SettingRow label="Process noise (Q)" htmlFor="settings-positioning-kalman-q">
        <SettingSlider
          id="settings-positioning-kalman-q"
          label="Kalman process noise"
          min={0}
          max={1}
          step={0.001}
          value={q}
          onChange={(value) => updateParameter('kalman_q', value)}
        />
      </SettingRow>
      <SettingRow label="Measurement noise (R)" htmlFor="settings-positioning-kalman-r">
        <SettingSlider
          id="settings-positioning-kalman-r"
          label="Kalman measurement noise"
          min={0}
          max={2}
          step={0.01}
          value={r}
          onChange={(value) => updateParameter('kalman_r', value)}
        />
      </SettingRow>
      <SettingRow label="Reset after" htmlFor="settings-positioning-kalman-reset">
        <SettingSlider
          id="settings-positioning-kalman-reset"
          label="Kalman reset after seconds"
          min={1}
          max={30}
          step={1}
          value={resetSeconds}
          onChange={(value) => updateParameter('kalman_reset_seconds', value)}
        />
      </SettingRow>
    </SettingSection>
  )
}
