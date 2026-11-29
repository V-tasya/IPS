import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import {
  HEATMAP_INTENSITY_MAX,
  HEATMAP_INTENSITY_MIN,
  HEATMAP_OPACITY_MAX,
  HEATMAP_OPACITY_MIN,
  HEATMAP_RADIUS_M_MAX,
  HEATMAP_RADIUS_M_MIN,
  SCAN_POINT_SIZE_MAX,
  SCAN_POINT_SIZE_MIN
} from '@/lib/heatmap/heatmap-limits'
import {
  isDeviceMarkerStyle,
  isMacBadge,
  MARKER_SIZE_MAX,
  MARKER_SIZE_MIN,
  type DeviceMarkerStyle,
  type MacBadge
} from '@/lib/map/device-marker'
import { readMapColor, type MapColor } from '@/lib/map/map-colors'
import { isMockScenario, type MockScenario } from '@/lib/mock-scenarios'
import { readBoolean, readNumberInRange, readRecord, STORAGE_KEYS } from '@/lib/storage/keys'
import { applyTheme, isTheme, type Theme, withThemeTransition } from '@/lib/theme'

type MarkerSettings = {
  style: DeviceMarkerStyle
  size: number
  anchorColor: MapColor
  tagColor: MapColor
  contrastStroke: boolean
  smoothTagMovement: boolean
  tagTrail: boolean
  macBadge: MacBadge
}

type HeatmapSettings = {
  opacity: number
  intensity: number
  // How far from a scan the heatmap reaches, in meters.
  radiusM: number
  lowColor: MapColor
  highColor: MapColor
}

type ScanPointSettings = {
  size: number
  color: MapColor
}

// What the Settings dialog edits.
type Settings = {
  theme: Theme
  showDebugInfo: boolean
  mockScenario: MockScenario
  markers: MarkerSettings
  heatmap: HeatmapSettings
  scanPoints: ScanPointSettings
}

type SettingsState = Settings & {
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
  setShowDebugInfo: (showDebugInfo: boolean) => void
  setMockScenario: (mockScenario: MockScenario) => void
  setMarkers: (markers: Partial<MarkerSettings>) => void
  setHeatmap: (heatmap: Partial<HeatmapSettings>) => void
  setScanPoints: (scanPoints: Partial<ScanPointSettings>) => void
}

const DEFAULTS: Settings = {
  theme: 'dark',
  showDebugInfo: false,
  mockScenario: 'default',
  markers: {
    style: 'circle',
    size: 32,
    anchorColor: 'blue',
    tagColor: 'violet',
    contrastStroke: false,
    smoothTagMovement: false,
    tagTrail: false,
    macBadge: 'none'
  },
  heatmap: { opacity: 0.4, intensity: 0.5, radiusM: 3, lowColor: 'red', highColor: 'green' },
  scanPoints: { size: 4, color: 'slate' }
}

function readMarkers(value: unknown): MarkerSettings {
  const raw = readRecord(value)
  const defaults = DEFAULTS.markers

  return {
    style: isDeviceMarkerStyle(raw.style) ? raw.style : defaults.style,
    size: Math.round(readNumberInRange(raw.size, MARKER_SIZE_MIN, MARKER_SIZE_MAX, defaults.size)),
    anchorColor: readMapColor(raw.anchorColor, defaults.anchorColor),
    tagColor: readMapColor(raw.tagColor, defaults.tagColor),
    contrastStroke: readBoolean(raw.contrastStroke, defaults.contrastStroke),
    smoothTagMovement: readBoolean(raw.smoothTagMovement, defaults.smoothTagMovement),
    tagTrail: readBoolean(raw.tagTrail, defaults.tagTrail),
    macBadge: isMacBadge(raw.macBadge) ? raw.macBadge : defaults.macBadge
  }
}

function readHeatmap(value: unknown): HeatmapSettings {
  const raw = readRecord(value)
  const defaults = DEFAULTS.heatmap

  return {
    opacity: readNumberInRange(
      raw.opacity,
      HEATMAP_OPACITY_MIN,
      HEATMAP_OPACITY_MAX,
      defaults.opacity
    ),
    intensity: readNumberInRange(
      raw.intensity,
      HEATMAP_INTENSITY_MIN,
      HEATMAP_INTENSITY_MAX,
      defaults.intensity
    ),
    radiusM: readNumberInRange(
      raw.radiusM,
      HEATMAP_RADIUS_M_MIN,
      HEATMAP_RADIUS_M_MAX,
      defaults.radiusM
    ),
    lowColor: readMapColor(raw.lowColor, defaults.lowColor),
    highColor: readMapColor(raw.highColor, defaults.highColor)
  }
}

function readScanPoints(value: unknown): ScanPointSettings {
  const raw = readRecord(value)
  const defaults = DEFAULTS.scanPoints

  return {
    size: Math.round(
      readNumberInRange(raw.size, SCAN_POINT_SIZE_MIN, SCAN_POINT_SIZE_MAX, defaults.size)
    ),
    color: readMapColor(raw.color, defaults.color)
  }
}

function readSettings(value: unknown): Settings {
  const raw = readRecord(value)

  return {
    theme: isTheme(raw.theme) ? raw.theme : DEFAULTS.theme,
    showDebugInfo: readBoolean(raw.showDebugInfo, DEFAULTS.showDebugInfo),
    mockScenario: isMockScenario(raw.mockScenario) ? raw.mockScenario : DEFAULTS.mockScenario,
    markers: readMarkers(raw.markers),
    heatmap: readHeatmap(raw.heatmap),
    scanPoints: readScanPoints(raw.scanPoints)
  }
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,
      setTheme: (theme) => {
        withThemeTransition(() => {
          applyTheme(theme)
          set({ theme })
        })
      },
      toggleTheme: () => {
        get().setTheme(get().theme === 'dark' ? 'light' : 'dark')
      },
      setShowDebugInfo: (showDebugInfo) => {
        set({ showDebugInfo })
      },
      setMockScenario: (mockScenario) => {
        set({ mockScenario })
      },
      setMarkers: (markers) => {
        set((state) => ({ markers: readMarkers({ ...state.markers, ...markers }) }))
      },
      setHeatmap: (heatmap) => {
        set((state) => ({ heatmap: readHeatmap({ ...state.heatmap, ...heatmap }) }))
      },
      setScanPoints: (scanPoints) => {
        set((state) => ({ scanPoints: readScanPoints({ ...state.scanPoints, ...scanPoints }) }))
      }
    }),
    {
      name: STORAGE_KEYS.settings,
      partialize: ({
        theme,
        showDebugInfo,
        mockScenario,
        markers,
        heatmap,
        scanPoints
      }): Settings => ({
        theme,
        showDebugInfo,
        mockScenario,
        markers,
        heatmap,
        scanPoints
      }),
      merge: (persisted, current) => ({ ...current, ...readSettings(persisted) })
    }
  )
)
