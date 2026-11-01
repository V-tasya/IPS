import { MOCK_MAP_HEIGHT_M, MOCK_MAP_WIDTH_M } from '@/mocks/fixtures/maps'

const COLUMNS = 11
const ROWS = 9
const FIRST_SCAN_SECONDS_AGO = 30
const SCAN_INTERVAL_SECONDS = 20

export type MockScan = {
  telemetryMessageId: string
  x_m: number
  y_m: number
  secondsAgo: number
}

// One Wi-Fi scan per grid point of the map, as if the tag had walked the whole floor.
export const mockScans: MockScan[] = Array.from({ length: COLUMNS * ROWS }, (_, index) => {
  const column = index % COLUMNS
  const row = Math.floor(index / COLUMNS)
  const jitterX = ((column * 17 + row * 13) % 7) * 0.004 - 0.012
  const jitterY = ((row * 19 + column * 11) % 7) * 0.004 - 0.012

  return {
    telemetryMessageId: `0198c0de-0004-7000-8000-${String(index).padStart(12, '0')}`,
    x_m: (0.04 + (column / (COLUMNS - 1)) * 0.92 + jitterX) * MOCK_MAP_WIDTH_M,
    y_m: (0.05 + (row / (ROWS - 1)) * 0.9 + jitterY) * MOCK_MAP_HEIGHT_M,
    secondsAgo: FIRST_SCAN_SECONDS_AGO + index * SCAN_INTERVAL_SECONDS
  }
})
