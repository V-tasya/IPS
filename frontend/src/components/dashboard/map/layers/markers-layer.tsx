import { useMemo } from 'react'
import { Layer } from 'react-konva'

import { DeviceType } from '@/api/generated/model'
import { DeviceMarker } from '@/components/dashboard/map/layers/device-marker'
import type { MapDevice } from '@/hooks/map/use-map-devices'
import { deviceMarkerLabel, macEnding } from '@/lib/devices'
import { contrastStrokeAt } from '@/lib/map/contrast-stroke'
import { mapColorHex } from '@/lib/map/map-colors'
import { unitToWorld, type MapSize } from '@/lib/map/map-geometry'
import type { MapTheme } from '@/lib/map/map-theme'
import { useSelectionStore } from '@/stores/data/selection-store'
import { useDevicePositionStore } from '@/stores/ui/device-position-store'
import { useSettingsStore } from '@/stores/ui/settings-store'

export function MarkersLayer({
  world,
  devices,
  showAnchors,
  showTags,
  theme,
  image
}: {
  world: MapSize
  devices: MapDevice[]
  showAnchors: boolean
  showTags: boolean
  theme: MapTheme
  image: HTMLImageElement | null
}) {
  const { style, size, anchorColor, tagColor, contrastStroke, smoothTagMovement, macBadge } =
    useSettingsStore((state) => state.markers)
  const selectedId = useSelectionStore((state) => state.selectedDeviceId)
  const ping = useDevicePositionStore((state) => state.ping)
  const worldWidth = world.width
  const worldHeight = world.height
  const frame = `${worldWidth}x${worldHeight}`
  const markers = useMemo(
    () =>
      devices.filter(({ device }) => (device.type === DeviceType.anchor ? showAnchors : showTags)),
    [devices, showAnchors, showTags]
  )
  const strokes = useMemo(() => {
    const bounds = { width: worldWidth, height: worldHeight }
    return markers.map((marker) => {
      const { x, y } = unitToWorld(marker, bounds)
      if (!contrastStroke || !image) {
        return theme.foreground
      }

      return contrastStrokeAt(image, x, y, bounds, size) ?? theme.foreground
    })
  }, [contrastStroke, image, markers, size, theme.foreground, worldHeight, worldWidth])

  return (
    <Layer>
      {markers.map((marker, index) => {
        const { device } = marker
        const isAnchor = device.type === DeviceType.anchor
        const colorId = isAnchor ? anchorColor : tagColor
        const badged = macBadge === 'both' || macBadge === (isAnchor ? 'anchors' : 'tags')
        return (
          <DeviceMarker
            key={device.id}
            id={device.id}
            {...unitToWorld(marker, world)}
            name={deviceMarkerLabel(device)}
            badge={badged ? macEnding(device.mac) : null}
            style={style}
            size={size}
            fill={mapColorHex(colorId)}
            stroke={strokes[index] ?? theme.foreground}
            ring={theme.ring}
            selected={device.id === selectedId}
            dimmed={!marker.pinned}
            pingToken={ping?.id === device.id ? ping.token : 0}
            smooth={smoothTagMovement && device.type === DeviceType.tag}
            frame={frame}
          />
        )
      })}
    </Layer>
  )
}
