import { LabeledSwitch } from '@/components/common/labeled-switch'
import {
  ColorSelect,
  SettingRow,
  SettingSection,
  SettingSlider
} from '@/components/settings/setting-controls'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  DEVICE_MARKER_STYLES,
  isDeviceMarkerStyle,
  isMacBadge,
  MAC_BADGE_OPTIONS,
  MARKER_SIZE_MAX,
  MARKER_SIZE_MIN
} from '@/lib/map/device-marker'
import { useSettingsStore } from '@/stores/ui/settings-store'

export function MarkerSettings() {
  const markers = useSettingsStore((state) => state.markers)
  const setMarkers = useSettingsStore((state) => state.setMarkers)

  return (
    <SettingSection title="Devices on map" description="How anchors and tags are drawn.">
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
      <SettingRow label="MAC ending" htmlFor="settings-mac-badge">
        <Select
          value={markers.macBadge}
          onValueChange={(value) => {
            if (isMacBadge(value)) setMarkers({ macBadge: value })
          }}
        >
          <SelectTrigger id="settings-mac-badge" className="w-full cursor-pointer sm:w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" side="bottom" align="end">
            {MAC_BADGE_OPTIONS.map((item) => (
              <SelectItem key={item.id} value={item.id} className="cursor-pointer">
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
      <LabeledSwitch
        id="settings-contrast-stroke"
        label="Contrast border"
        ariaLabel="Toggle contrast border"
        checked={markers.contrastStroke}
        onChange={(contrastStroke) => setMarkers({ contrastStroke })}
      />
      <LabeledSwitch
        id="settings-smooth-tag-movement"
        label="Smooth tag movement"
        ariaLabel="Toggle smooth tag movement"
        checked={markers.smoothTagMovement}
        onChange={(smoothTagMovement) => setMarkers({ smoothTagMovement })}
      />
      <LabeledSwitch
        id="settings-tag-trail"
        label="Tag trail of the last 10 s"
        ariaLabel="Toggle tag trail"
        checked={markers.tagTrail}
        onChange={(tagTrail) => setMarkers({ tagTrail })}
      />
    </SettingSection>
  )
}
