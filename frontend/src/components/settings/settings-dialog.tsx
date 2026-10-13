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
  SAMPLE_DOT_MAX,
  SAMPLE_DOT_MIN,
  HEATMAP_INTENSITY_MAX,
  HEATMAP_INTENSITY_MIN,
  HEATMAP_OPACITY_MAX,
  HEATMAP_OPACITY_MIN,
  MARKER_SIZE_MAX,
  MARKER_SIZE_MIN,
  DEVICE_MARKER_COLORS,
  DEVICE_MARKER_STYLES,
  isDeviceMarkerColor,
  isDeviceMarkerStyle,
  type DeviceMarkerColor
} from '@/lib/map/device-marker'
import { cn } from '@/lib/utils'
import { useDebugStore } from '@/stores/ui/debug-store'
import { useDeviceMarkerStore } from '@/stores/ui/device-marker-store'

function ColorSwatch({ color }: { color: DeviceMarkerColor }) {
  const entry = DEVICE_MARKER_COLORS.find((item) => item.id === color)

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

function DeviceMarkerSettings() {
  const style = useDeviceMarkerStore((state) => state.style)
  const size = useDeviceMarkerStore((state) => state.size)
  const anchorColor = useDeviceMarkerStore((state) => state.anchorColor)
  const tagColor = useDeviceMarkerStore((state) => state.tagColor)
  const contrastStroke = useDeviceMarkerStore((state) => state.contrastStroke)
  const setStyle = useDeviceMarkerStore((state) => state.setStyle)
  const setSize = useDeviceMarkerStore((state) => state.setSize)
  const setAnchorColor = useDeviceMarkerStore((state) => state.setAnchorColor)
  const setTagColor = useDeviceMarkerStore((state) => state.setTagColor)
  const setContrastStroke = useDeviceMarkerStore((state) => state.setContrastStroke)

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="font-medium">Devices on map</p>
        <p className="text-muted-foreground">How anchors and tags are drawn.</p>
      </div>
      <SettingRow label="Style" htmlFor="settings-marker-style">
        <Select
          value={style}
          onValueChange={(value) => {
            if (isDeviceMarkerStyle(value)) setStyle(value)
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
        <Slider
          id="settings-marker-size"
          className="w-full cursor-pointer sm:w-52"
          min={MARKER_SIZE_MIN}
          max={MARKER_SIZE_MAX}
          step={1}
          value={[size]}
          onValueChange={(value) => {
            const next = Array.isArray(value) ? value[0] : value
            if (typeof next === 'number' && Number.isFinite(next)) {
              setSize(next)
            }
          }}
          aria-label="Marker size"
        />
      </SettingRow>
      <SettingRow label="Anchor color" htmlFor="settings-anchor-color">
        <ColorSelect id="settings-anchor-color" value={anchorColor} onChange={setAnchorColor} />
      </SettingRow>
      <SettingRow label="Tag color" htmlFor="settings-tag-color">
        <ColorSelect id="settings-tag-color" value={tagColor} onChange={setTagColor} />
      </SettingRow>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="settings-contrast-stroke" className="font-normal">
          Contrast border
        </Label>
        <Switch
          id="settings-contrast-stroke"
          checked={contrastStroke}
          onCheckedChange={(checked) => setContrastStroke(checked === true)}
          aria-label="Toggle contrast border"
        />
      </div>
    </div>
  )
}

function HeatmapSettings() {
  const opacity = useDeviceMarkerStore((state) => state.heatmapOpacity)
  const intensity = useDeviceMarkerStore((state) => state.heatmapIntensity)
  const lowColor = useDeviceMarkerStore((state) => state.heatmapLowColor)
  const highColor = useDeviceMarkerStore((state) => state.heatmapHighColor)
  const setHeatmapOpacity = useDeviceMarkerStore((state) => state.setHeatmapOpacity)
  const setHeatmapIntensity = useDeviceMarkerStore((state) => state.setHeatmapIntensity)
  const setHeatmapLowColor = useDeviceMarkerStore((state) => state.setHeatmapLowColor)
  const setHeatmapHighColor = useDeviceMarkerStore((state) => state.setHeatmapHighColor)
  const dotSize = useDeviceMarkerStore((state) => state.sampleDotSize)
  const dotColor = useDeviceMarkerStore((state) => state.sampleDotColor)
  const setSampleDotSize = useDeviceMarkerStore((state) => state.setSampleDotSize)
  const setSampleDotColor = useDeviceMarkerStore((state) => state.setSampleDotColor)

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="font-medium">Heatmap</p>
        <p className="text-muted-foreground">Opacity, intensity, and signal colors.</p>
      </div>
      <SettingRow label="Opacity" htmlFor="settings-heatmap-opacity">
        <Slider
          id="settings-heatmap-opacity"
          className="w-full cursor-pointer sm:w-52"
          min={HEATMAP_OPACITY_MIN}
          max={HEATMAP_OPACITY_MAX}
          step={0.01}
          value={[opacity]}
          onValueChange={(value) => {
            const next = Array.isArray(value) ? value[0] : value
            if (typeof next === 'number' && Number.isFinite(next)) {
              setHeatmapOpacity(next)
            }
          }}
          aria-label="Heatmap opacity"
        />
      </SettingRow>
      <SettingRow label="Intensity" htmlFor="settings-heatmap-intensity">
        <Slider
          id="settings-heatmap-intensity"
          className="w-full cursor-pointer sm:w-52"
          min={HEATMAP_INTENSITY_MIN}
          max={HEATMAP_INTENSITY_MAX}
          step={0.01}
          value={[intensity]}
          onValueChange={(value) => {
            const next = Array.isArray(value) ? value[0] : value
            if (typeof next === 'number' && Number.isFinite(next)) {
              setHeatmapIntensity(next)
            }
          }}
          aria-label="Heatmap intensity"
        />
      </SettingRow>
      <SettingRow label="Lowest strength" htmlFor="settings-heatmap-low">
        <ColorSelect id="settings-heatmap-low" value={lowColor} onChange={setHeatmapLowColor} />
      </SettingRow>
      <SettingRow label="Top strength" htmlFor="settings-heatmap-high">
        <ColorSelect id="settings-heatmap-high" value={highColor} onChange={setHeatmapHighColor} />
      </SettingRow>
      <SettingRow label="Dot size" htmlFor="settings-sample-dot-size">
        <Slider
          id="settings-sample-dot-size"
          className="w-full cursor-pointer sm:w-52"
          min={SAMPLE_DOT_MIN}
          max={SAMPLE_DOT_MAX}
          step={1}
          value={[dotSize]}
          onValueChange={(value) => {
            const next = Array.isArray(value) ? value[0] : value
            if (typeof next === 'number' && Number.isFinite(next)) {
              setSampleDotSize(next)
            }
          }}
          aria-label="Sample dot size"
        />
      </SettingRow>
      <SettingRow label="Dot color" htmlFor="settings-sample-dot-color">
        <ColorSelect id="settings-sample-dot-color" value={dotColor} onChange={setSampleDotColor} />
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
  value: DeviceMarkerColor
  onChange: (color: DeviceMarkerColor) => void
}) {
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (isDeviceMarkerColor(next)) onChange(next)
      }}
    >
      <SelectTrigger id={id} className="w-full cursor-pointer sm:w-52">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" side="bottom" align="end">
        {DEVICE_MARKER_COLORS.map((item) => (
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
  const showDebugInfo = useDebugStore((state) => state.showDebugInfo)
  const setShowDebugInfo = useDebugStore((state) => state.setShowDebugInfo)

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
