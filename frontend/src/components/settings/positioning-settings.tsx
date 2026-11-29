import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { errorMessage } from '@/api/error'
import { getListDevicesQueryKey } from '@/api/generated/devices/devices'
import {
  getListPositioningConfigsQueryKey,
  useCreatePositioningConfig,
  useListPositioningConfigs,
  useSetAnchorHeight,
  useUpdatePositioningConfig
} from '@/api/generated/maps/maps'
import { setAnchorHeightBodyZMMax, setAnchorHeightBodyZMMin } from '@/api/generated/maps/maps.zod'
import type { PositioningConfigResponse } from '@/api/generated/model'
import { NumberInput } from '@/components/common/number-input'
import { SettingRow, SettingSection, SettingSlider } from '@/components/settings/setting-controls'
import { Button } from '@/components/ui/button'
import { useActiveMap } from '@/hooks/api/use-maps'
import { parseHeight } from '@/lib/devices'
import { toast } from '@/lib/toast'

// The backend reads the first config of a map and falls back to these defaults
// (backend/src/ips/domains/positioning/service.py).
const PARAMETERS = [
  {
    name: 'kalman_q',
    label: 'Process noise (Q)',
    description: 'Kalman process noise',
    min: 0,
    max: 1,
    step: 0.001,
    fallback: 0.01,
    digits: 3
  },
  // R = 0 makes the Kalman gain singular, so the lowest value only nearly turns smoothing off.
  {
    name: 'kalman_r',
    label: 'Measurement noise (R)',
    description: 'Kalman measurement noise',
    min: 0.01,
    max: 2,
    step: 0.01,
    fallback: 0.1,
    digits: 2
  },
  {
    name: 'kalman_reset_seconds',
    label: 'Reset after (s)',
    description: 'Kalman reset after seconds without a position',
    min: 1,
    max: 30,
    step: 1,
    fallback: 5,
    digits: 0
  },
  {
    name: 'max_trilateration_residual_m',
    label: 'Max residual (m)',
    description: 'Largest trilateration error of a position that is still saved',
    min: 0.5,
    max: 10,
    step: 0.1,
    fallback: 2,
    digits: 1
  },
  {
    name: 'nlos_threshold_db',
    label: 'NLOS threshold (dB)',
    description: 'RSSI minus first path power above which an anchor counts as blocked',
    min: 0,
    max: 20,
    step: 0.5,
    fallback: 6,
    digits: 1
  },
  {
    name: 'nlos_weight',
    label: 'NLOS weight',
    description: 'Trust in the distance to a blocked anchor, from almost none to full',
    min: 0.05,
    max: 1,
    step: 0.05,
    fallback: 0.3,
    digits: 2
  }
] as const

type ParameterName = (typeof PARAMETERS)[number]['name']

const DEFAULT_CONFIG_NAME = 'Default'

function savedParameter(parameters: Record<string, unknown> | undefined, name: string) {
  const value = parameters?.[name]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

export function PositioningSettings() {
  const queryClient = useQueryClient()
  const { map } = useActiveMap()
  const mapId = map?.id ?? ''
  const configs = useListPositioningConfigs(mapId, { query: { enabled: map !== null } })
  const config = configs.data?.at(0)
  // What a slider shows while it is dragged and saved, so it does not jump back to the old value.
  const [draft, setDraft] = useState<Partial<Record<ParameterName, number>>>({})

  const onSaved = (saved: PositioningConfigResponse) => {
    queryClient.setQueryData<PositioningConfigResponse[]>(
      getListPositioningConfigsQueryKey(saved.map_id),
      (list) =>
        list?.some((item) => item.id === saved.id)
          ? list.map((item) => (item.id === saved.id ? saved : item))
          : [saved, ...(list ?? [])]
    )
    setDraft({})
  }
  const onFailed = () => setDraft({})
  const createConfig = useCreatePositioningConfig({
    mutation: { onSuccess: onSaved, onError: onFailed }
  })
  const updateConfig = useUpdatePositioningConfig({
    mutation: { onSuccess: onSaved, onError: onFailed }
  })
  const saving = createConfig.isPending || updateConfig.isPending
  const error = createConfig.error ?? updateConfig.error

  if (!map || configs.isPending) {
    return null
  }

  const reset = () => {
    if (config) {
      updateConfig.mutate(
        { mapId, configId: config.id, data: { parameters: {} } },
        { onSuccess: () => toast.success('Positioning reset to the defaults') }
      )
    }
  }

  const save = (name: ParameterName, value: number) => {
    const parameters = { ...config?.parameters, [name]: value }
    if (config) {
      updateConfig.mutate({ mapId, configId: config.id, data: { parameters } })
    } else {
      createConfig.mutate({ mapId, data: { name: DEFAULT_CONFIG_NAME, parameters } })
    }
  }

  return (
    <SettingSection
      title="Positioning"
      description="How tag positions on the active map are computed."
      action={
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={saving || !config || Object.keys(config.parameters).length === 0}
          onClick={reset}
        >
          Reset
        </Button>
      }
    >
      {PARAMETERS.map((parameter) => {
        const id = `settings-positioning-${parameter.name}`
        const value =
          draft[parameter.name] ??
          savedParameter(config?.parameters, parameter.name) ??
          parameter.fallback

        return (
          <SettingRow
            key={parameter.name}
            htmlFor={id}
            label={
              <>
                {parameter.label}{' '}
                <span className="font-mono text-muted-foreground tabular-nums">
                  {value.toFixed(parameter.digits)}
                </span>
              </>
            }
          >
            <SettingSlider
              id={id}
              label={parameter.description}
              min={parameter.min}
              max={parameter.max}
              step={parameter.step}
              value={value}
              disabled={saving}
              onChange={(next) => setDraft((current) => ({ ...current, [parameter.name]: next }))}
              onCommit={(next) => save(parameter.name, next)}
            />
          </SettingRow>
        )
      })}
      {configs.error || error ? (
        <p role="alert" className="text-destructive">
          {errorMessage(configs.error ?? error)}
        </p>
      ) : null}
      <AnchorHeightRow mapId={mapId} />
    </SettingSection>
  )
}

// Sets one height for every anchor on the map. Each anchor's own height is in the device list.
function AnchorHeightRow({ mapId }: { mapId: string }) {
  const queryClient = useQueryClient()
  const [text, setText] = useState('0')
  const height = parseHeight(text, setAnchorHeightBodyZMMin, setAnchorHeightBodyZMMax)
  const setAnchorHeight = useSetAnchorHeight({
    mutation: {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: getListDevicesQueryKey() })
        toast.success('Anchor heights updated')
      }
    }
  })
  const id = 'settings-positioning-anchor-height'

  return (
    <>
      <SettingRow htmlFor={id} label="Height of all anchors (m)">
        <div className="flex w-full gap-2 sm:w-52">
          <NumberInput
            id={id}
            min={setAnchorHeightBodyZMMin}
            max={setAnchorHeightBodyZMMax}
            step={0.05}
            value={text}
            aria-invalid={height === null}
            className="font-mono tabular-nums"
            onChange={(event) => setText(event.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            disabled={height === null || setAnchorHeight.isPending}
            onClick={() => {
              if (height !== null) {
                setAnchorHeight.mutate({ mapId, data: { z_m: height } })
              }
            }}
          >
            Apply
          </Button>
        </div>
      </SettingRow>
      {setAnchorHeight.error ? (
        <p role="alert" className="text-destructive">
          {errorMessage(setAnchorHeight.error)}
        </p>
      ) : null}
    </>
  )
}
