import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import {
  readHeatmapIntensity,
  readHeatmapOpacity,
  readMarkerColor,
  readMarkerSize,
  readMarkerStyle,
  readSampleDotSize,
  type DeviceMarkerColor,
  type DeviceMarkerStyle
} from '@/lib/map/device-marker'

export const DEVICE_MARKER_STORAGE_KEY = 'ips-device-markers'

type DeviceMarkerState = {
  style: DeviceMarkerStyle
  size: number
  anchorColor: DeviceMarkerColor
  tagColor: DeviceMarkerColor
  contrastStroke: boolean
  heatmapOpacity: number
  heatmapIntensity: number
  heatmapLowColor: DeviceMarkerColor
  heatmapHighColor: DeviceMarkerColor
  showCursorRssi: boolean
  showSampleDots: boolean
  sampleDotSize: number
  sampleDotColor: DeviceMarkerColor
  setStyle: (style: DeviceMarkerStyle) => void
  setSize: (size: number) => void
  setAnchorColor: (color: DeviceMarkerColor) => void
  setTagColor: (color: DeviceMarkerColor) => void
  setContrastStroke: (enabled: boolean) => void
  setHeatmapOpacity: (opacity: number) => void
  setHeatmapIntensity: (intensity: number) => void
  setHeatmapLowColor: (color: DeviceMarkerColor) => void
  setHeatmapHighColor: (color: DeviceMarkerColor) => void
  setShowCursorRssi: (enabled: boolean) => void
  setShowSampleDots: (enabled: boolean) => void
  setSampleDotSize: (size: number) => void
  setSampleDotColor: (color: DeviceMarkerColor) => void
}

const DEFAULTS = {
  style: 'circle',
  size: 32,
  anchorColor: 'blue',
  tagColor: 'violet',
  contrastStroke: true,
  heatmapOpacity: 0.4,
  heatmapIntensity: 0.5,
  heatmapLowColor: 'red',
  heatmapHighColor: 'green',
  showCursorRssi: false,
  showSampleDots: false,
  sampleDotSize: 4,
  sampleDotColor: 'slate'
} as const satisfies Pick<
  DeviceMarkerState,
  | 'style'
  | 'size'
  | 'anchorColor'
  | 'tagColor'
  | 'contrastStroke'
  | 'heatmapOpacity'
  | 'heatmapIntensity'
  | 'heatmapLowColor'
  | 'heatmapHighColor'
  | 'showCursorRssi'
  | 'showSampleDots'
  | 'sampleDotSize'
  | 'sampleDotColor'
>

function readSettings(value: unknown) {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}

  return {
    style: readMarkerStyle(raw.style),
    size: readMarkerSize(raw.size),
    anchorColor: readMarkerColor(raw.anchorColor, DEFAULTS.anchorColor),
    tagColor: readMarkerColor(raw.tagColor, DEFAULTS.tagColor),
    contrastStroke:
      typeof raw.contrastStroke === 'boolean' ? raw.contrastStroke : DEFAULTS.contrastStroke,
    heatmapOpacity: readHeatmapOpacity(raw.heatmapOpacity),
    heatmapIntensity: readHeatmapIntensity(raw.heatmapIntensity),
    heatmapLowColor: readMarkerColor(raw.heatmapLowColor, DEFAULTS.heatmapLowColor),
    heatmapHighColor: readMarkerColor(raw.heatmapHighColor, DEFAULTS.heatmapHighColor),
    showCursorRssi:
      typeof raw.showCursorRssi === 'boolean' ? raw.showCursorRssi : DEFAULTS.showCursorRssi,
    showSampleDots:
      typeof raw.showSampleDots === 'boolean' ? raw.showSampleDots : DEFAULTS.showSampleDots,
    sampleDotSize: readSampleDotSize(raw.sampleDotSize),
    sampleDotColor: readMarkerColor(raw.sampleDotColor, DEFAULTS.sampleDotColor)
  }
}

export const useDeviceMarkerStore = create<DeviceMarkerState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      setStyle: (style) => set({ style }),
      setSize: (size) => set({ size: readMarkerSize(size) }),
      setAnchorColor: (anchorColor) => set({ anchorColor }),
      setTagColor: (tagColor) => set({ tagColor }),
      setContrastStroke: (contrastStroke) => set({ contrastStroke }),
      setHeatmapOpacity: (heatmapOpacity) =>
        set({ heatmapOpacity: readHeatmapOpacity(heatmapOpacity) }),
      setHeatmapIntensity: (heatmapIntensity) =>
        set({ heatmapIntensity: readHeatmapIntensity(heatmapIntensity) }),
      setHeatmapLowColor: (heatmapLowColor) => set({ heatmapLowColor }),
      setHeatmapHighColor: (heatmapHighColor) => set({ heatmapHighColor }),
      setShowCursorRssi: (showCursorRssi) => set({ showCursorRssi }),
      setShowSampleDots: (showSampleDots) => set({ showSampleDots }),
      setSampleDotSize: (sampleDotSize) => set({ sampleDotSize: readSampleDotSize(sampleDotSize) }),
      setSampleDotColor: (sampleDotColor) => set({ sampleDotColor })
    }),
    {
      name: DEVICE_MARKER_STORAGE_KEY,
      partialize: (state) => ({
        style: state.style,
        size: state.size,
        anchorColor: state.anchorColor,
        tagColor: state.tagColor,
        contrastStroke: state.contrastStroke,
        heatmapOpacity: state.heatmapOpacity,
        heatmapIntensity: state.heatmapIntensity,
        heatmapLowColor: state.heatmapLowColor,
        heatmapHighColor: state.heatmapHighColor,
        showCursorRssi: state.showCursorRssi,
        showSampleDots: state.showSampleDots,
        sampleDotSize: state.sampleDotSize,
        sampleDotColor: state.sampleDotColor
      }),
      merge: (persisted, current) => ({
        ...current,
        ...readSettings(persisted)
      })
    }
  )
)
