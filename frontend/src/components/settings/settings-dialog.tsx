import { Settings } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { useTheme } from '@/hooks/ui/use-theme'
import {
  HEATMAP_INTENSITY_MAX,
  HEATMAP_INTENSITY_MIN,
  HEATMAP_OPACITY_MAX,
  HEATMAP_OPACITY_MIN,
  SCAN_POINT_SIZE_MAX,
  SCAN_POINT_SIZE_MIN
} from '@/lib/heatmap/heatmap'
import {
  DEVICE_MARKER_STYLES,
  isDeviceMarkerStyle,
  MARKER_SIZE_MAX,
  MARKER_SIZE_MIN
} from '@/lib/map/device-marker'
import { isMapColor, MAP_COLORS, type MapColor } from '@/lib/map/map-colors'
import { cn } from '@/lib/utils'
import { useSettingsStore } from '@/stores/ui/settings-store'

function ColorSwatch({ color }: { color: MapColor }) {
  const entry = MAP_COLORS.find((item) => item.id === color)

  return (
    <span
      className="size-3 shrink-0 rounded-sm ring-1 ring-foreground/20"
      style={{ backgroundColor: entry?.hex }}
    />
  )
}

function SettingRow({
  label,
  htmlFor,
  children
}: {
  label: string
  htmlFor: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <Label htmlFor={htmlFor} className="font-normal">
        {label}
      </Label>
      {children}
    </div>
  )
}

function SettingSlider({
  id,
  label,
  min,
  max,
  step,
  value,
  onChange
}: {
  id: string
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (value: number) => void
}) {
  return (
    <Slider
      id={id}
      className="w-full cursor-pointer sm:w-52"
      min={min}
      max={max}
      step={step}
      value={[value]}
      onValueChange={(next) => {
        const [first] = next
        if (Number.isFinite(first)) {
          onChange(first)
        }
      }}
      aria-label={label}
    />
  )
}

function DeviceMarkerSettings() {
  const markers = useSettingsStore((state) => state.markers)
  const setMarkers = useSettingsStore((state) => state.setMarkers)

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="font-medium">Devices on map</p>
        <p className="text-muted-foreground">How anchors and tags are drawn.</p>
      </div>
      <SettingRow label="Style" htmlFor="settings-marker-style">
        <Select
          value={markers.style}
          onValueChange={(value) => {
            if (isDeviceMarkerStyle(value)) setMarkers({ style: value })
          }}
        >
          <SelectTrigger id="settings-marker-style" className="w-full cursor-pointer sm:w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" side="bottom" align="end">
            {DEVICE_MARKER_STYLES.map((item) => (
              <SelectItem key={item.id} value={item.id} className="cursor-pointer">
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
      <SettingRow label="Size" htmlFor="settings-marker-size">
        <SettingSlider
          id="settings-marker-size"
          label="Marker size"
          min={MARKER_SIZE_MIN}
          max={MARKER_SIZE_MAX}
          step={1}
          value={markers.size}
          onChange={(size) => setMarkers({ size })}
        />
      </SettingRow>
      <SettingRow label="Anchor color" htmlFor="settings-anchor-color">
        <ColorSelect
          id="settings-anchor-color"
          value={markers.anchorColor}
          onChange={(anchorColor) => setMarkers({ anchorColor })}
        />
      </SettingRow>
      <SettingRow label="Tag color" htmlFor="settings-tag-color">
        <ColorSelect
          id="settings-tag-color"
          value={markers.tagColor}
          onChange={(tagColor) => setMarkers({ tagColor })}
        />
      </SettingRow>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="settings-contrast-stroke" className="font-normal">
          Contrast border
        </Label>
        <Switch
          id="settings-contrast-stroke"
          checked={markers.contrastStroke}
          onCheckedChange={(checked) => setMarkers({ contrastStroke: checked === true })}
          aria-label="Toggle contrast border"
        />
      </div>
    </div>
  )
}

function HeatmapSettings() {
  const heatmap = useSettingsStore((state) => state.heatmap)
  const scanPoints = useSettingsStore((state) => state.scanPoints)
  const setHeatmap = useSettingsStore((state) => state.setHeatmap)
  const setScanPoints = useSettingsStore((state) => state.setScanPoints)

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="font-medium">Heatmap</p>
        <p className="text-muted-foreground">Opacity, intensity, and signal colors.</p>
      </div>
      <SettingRow label="Opacity" htmlFor="settings-heatmap-opacity">
        <SettingSlider
          id="settings-heatmap-opacity"
          label="Heatmap opacity"
          min={HEATMAP_OPACITY_MIN}
          max={HEATMAP_OPACITY_MAX}
          step={0.01}
          value={heatmap.opacity}
          onChange={(opacity) => setHeatmap({ opacity })}
        />
      </SettingRow>
      <SettingRow label="Intensity" htmlFor="settings-heatmap-intensity">
        <SettingSlider
          id="settings-heatmap-intensity"
          label="Heatmap intensity"
          min={HEATMAP_INTENSITY_MIN}
          max={HEATMAP_INTENSITY_MAX}
          step={0.01}
          value={heatmap.intensity}
          onChange={(intensity) => setHeatmap({ intensity })}
        />
      </SettingRow>
      <SettingRow label="Lowest strength" htmlFor="settings-heatmap-low">
        <ColorSelect
          id="settings-heatmap-low"
          value={heatmap.lowColor}
          onChange={(lowColor) => setHeatmap({ lowColor })}
        />
      </SettingRow>
      <SettingRow label="Top strength" htmlFor="settings-heatmap-high">
        <ColorSelect
          id="settings-heatmap-high"
          value={heatmap.highColor}
          onChange={(highColor) => setHeatmap({ highColor })}
        />
      </SettingRow>
      <SettingRow label="Dot size" htmlFor="settings-scan-point-size">
        <SettingSlider
          id="settings-scan-point-size"
          label="Scan point size"
          min={SCAN_POINT_SIZE_MIN}
          max={SCAN_POINT_SIZE_MAX}
          step={1}
          value={scanPoints.size}
          onChange={(size) => setScanPoints({ size })}
        />
      </SettingRow>
      <SettingRow label="Dot color" htmlFor="settings-scan-point-color">
        <ColorSelect
          id="settings-scan-point-color"
          value={scanPoints.color}
          onChange={(color) => setScanPoints({ color })}
        />
      </SettingRow>
    </div>
  )
}

function ColorSelect({
  id,
  value,
  onChange
}: {
  id: string
  value: MapColor
  onChange: (color: MapColor) => void
}) {
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (isMapColor(next)) onChange(next)
      }}
    >
      <SelectTrigger id={id} className="w-full cursor-pointer sm:w-52">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" side="bottom" align="end">
        {MAP_COLORS.map((item) => (
          <SelectItem key={item.id} value={item.id} className="cursor-pointer">
            <ColorSwatch color={item.id} />
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function SettingsDialog() {
  const { theme, setTheme } = useTheme()
  const isDark = theme === 'dark'
  const showDebugInfo = useSettingsStore((state) => state.showDebugInfo)
  const setShowDebugInfo = useSettingsStore((state) => state.setShowDebugInfo)

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Open settings"
          title="Settings"
        >
          <Settings />
        </Button>
      </DialogTrigger>
      <DialogContent
        className={cn(
          'flex h-[min(85svh,40rem)] max-h-[min(85svh,40rem)] flex-col overflow-hidden sm:max-w-lg'
        )}
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Application preferences.</DialogDescription>
        </DialogHeader>
        <ScrollArea className="min-h-0 flex-1">
          <div className="space-y-4 pr-3">
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="settings-dark-mode" className="font-normal">
                Dark mode
              </Label>
              <Switch
                id="settings-dark-mode"
                checked={isDark}
                onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
                aria-label="Toggle dark mode"
              />
            </div>
            <Separator />
            <DeviceMarkerSettings />
            <Separator />
            <HeatmapSettings />
            <Separator />
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="settings-debug-info" className="font-normal">
                Show debug info
              </Label>
              <Switch
                id="settings-debug-info"
                checked={showDebugInfo}
                onCheckedChange={(checked) => setShowDebugInfo(checked === true)}
                aria-label="Toggle debug info"
              />
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
