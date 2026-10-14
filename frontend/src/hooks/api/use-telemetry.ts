import { useListTelemetry } from '@/api/generated/telemetry/telemetry'

export function useTelemetry(
  deviceId: string | null,
  page?: { limit?: number; before?: string | null }
) {
  return useListTelemetry(
    { device_id: deviceId ?? '', limit: page?.limit, before: page?.before },
    { query: { enabled: deviceId !== null && deviceId !== '' } }
  )
}
