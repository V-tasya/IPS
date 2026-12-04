import {
  ColorSelect,
  SettingRow,
  SettingSection,
  SettingSlider
} from '@/components/settings/setting-controls'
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
import { useSettingsStore } from '@/stores/ui/settings-store'

export function HeatmapSettings() {
  const heatmap = useSettingsStore((state) => state.heatmap)
  const scanPoints = useSettingsStore((state) => state.scanPoints)
  const setHeatmap = useSettingsStore((state) => state.setHeatmap)
  const setScanPoints = useSettingsStore((state) => state.setScanPoints)

  return (
    <SettingSection title="Heatmap" description="Opacity, intensity, reach, and signal colors.">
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
      <SettingRow
        label={
          <>
            Reach from a scan (m){' '}
            <span className="font-mono text-muted-foreground tabular-nums">
              {heatmap.radiusM.toFixed(1)}
            </span>
          </>
        }
        htmlFor="settings-heatmap-radius"
      >
        <SettingSlider
          id="settings-heatmap-radius"
          label="Heatmap reach from a scan in meters"
          min={HEATMAP_RADIUS_M_MIN}
          max={HEATMAP_RADIUS_M_MAX}
          step={0.5}
          value={heatmap.radiusM}
          onChange={(radiusM) => setHeatmap({ radiusM })}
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
    </SettingSection>
  )
}
