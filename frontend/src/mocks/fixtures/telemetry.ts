import {
  DeviceStatus,
  TelemetryMessageType,
  type DeviceStateResponse,
  type TelemetryMessageResponse
} from '@/api/generated/model'
import { MOCK_DEVICE_IDS } from '@/mocks/fixtures/devices'
import { secondsAgo } from '@/mocks/fixtures/time'

type Profile = {
  lastSeenSeconds: number
  intervalSeconds: number
  state: DeviceStateResponse
  // A tag also sends ranging messages, which carry no device state.
  ranging: boolean
}

const PROFILES: Record<string, Profile> = {
  [MOCK_DEVICE_IDS.anchor1]: {
    lastSeenSeconds: 6,
    intervalSeconds: 30,
    state: { status: DeviceStatus.active, battery_level: 96 },
    ranging: false
  },
  [MOCK_DEVICE_IDS.anchor2]: {
    lastSeenSeconds: 11,
    intervalSeconds: 30,
    state: { status: DeviceStatus.active, battery_level: 58 },
    ranging: false
  },
  [MOCK_DEVICE_IDS.anchor3]: {
    lastSeenSeconds: 260,
    intervalSeconds: 30,
    state: { status: DeviceStatus.error, battery_level: 9 },
    ranging: false
  },
  [MOCK_DEVICE_IDS.tag1]: {
    lastSeenSeconds: 2,
    intervalSeconds: 5,
    state: { status: DeviceStatus.active, battery_level: 87 },
    ranging: true
  }
}

const HISTORY_LENGTH = 60

export function mockTelemetry(deviceId: string): TelemetryMessageResponse[] {
  const profile = PROFILES[deviceId]
  if (!profile) {
    return []
  }

  return Array.from({ length: HISTORY_LENGTH }, (_, index) => {
    const service = !profile.ranging || index % 3 === 2
    const reportedAt = secondsAgo(profile.lastSeenSeconds + index * profile.intervalSeconds)
    return {
      id: `0198c0de-0001-7000-8000-${deviceId.slice(-4)}${String(index).padStart(8, '0')}`,
      device_id: deviceId,
      type: service ? TelemetryMessageType.service : TelemetryMessageType.uwb,
      reported_at: reportedAt,
      state: service ? profile.state : null,
      created_at: reportedAt
    }
  })
}

// A service message sent now, with the same state as the history, so the REST answers agree.
export function mockServiceMessage(deviceId: string): TelemetryMessageResponse | null {
  const profile = PROFILES[deviceId]
  if (!profile) {
    return null
  }

  const reportedAt = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    device_id: deviceId,
    type: TelemetryMessageType.service,
    reported_at: reportedAt,
    state: profile.state,
    created_at: reportedAt
  }
}
