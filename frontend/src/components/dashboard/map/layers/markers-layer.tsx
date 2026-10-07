import { useEffect, useMemo, useState } from 'react'
import { Circle, Group, Layer, Rect, Text } from 'react-konva'

import type { MapSize } from '@/hooks/ui/use-map-viewport'
import { animateNumber } from '@/lib/animate'
import { contrastStrokeAt, inkOnFill } from '@/lib/map/contrast-stroke'
import { resolveMarkerFill } from '@/lib/map/device-marker'
import { MAP_DEVICES } from '@/lib/map/devices'
import type { MapTheme } from '@/lib/map/map-theme'
import { useDeviceMarkerStore } from '@/stores/ui/device-marker-store'
import { devicePosition, useDeviceSelectionStore } from '@/stores/ui/device-selection-store'

const MARKER_FONT = 'Geist Mono Variable, ui-monospace, monospace'

function darkenHex(color: string) {
  const match = /^#([\da-f]{6})$/i.exec(color.trim())
  if (!match) {
    return color
  }

  const value = Number.parseInt(match[1], 16)
  const red = Math.max(0, Math.round(((value >> 16) & 255) * 0.86))
  const green = Math.max(0, Math.round(((value >> 8) & 255) * 0.86))
  const blue = Math.max(0, Math.round((value & 255) * 0.86))
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

export function MarkersLayer({
  world,
  showAnchors,
  showTags,
  theme,
  image
}: {
  world: MapSize
  showAnchors: boolean
  showTags: boolean
  theme: MapTheme
  image: HTMLImageElement | null
}) {
  const style = useDeviceMarkerStore((state) => state.style)
  const size = useDeviceMarkerStore((state) => state.size)
  const anchorColor = useDeviceMarkerStore((state) => state.anchorColor)
  const tagColor = useDeviceMarkerStore((state) => state.tagColor)
  const contrastStroke = useDeviceMarkerStore((state) => state.contrastStroke)
  const positions = useDeviceSelectionStore((state) => state.positions)
  const selectedId = useDeviceSelectionStore((state) => state.selectedId)
  const ping = useDeviceSelectionStore((state) => state.ping)
  const worldWidth = world.width
  const worldHeight = world.height
  const markers = useMemo(
    () =>
      MAP_DEVICES.filter((device) => (device.kind === 'anchor' ? showAnchors : showTags)).map(
        (device) => {
          const point = devicePosition(device.id, positions) ?? { nx: device.nx, ny: device.ny }
          return { ...device, nx: point.nx, ny: point.ny }
        }
      ),
    [positions, showAnchors, showTags]
  )
  const strokes = useMemo(() => {
    const bounds = { width: worldWidth, height: worldHeight }
    return markers.map((marker) => {
      const x = marker.nx * worldWidth
      const y = marker.ny * worldHeight
      if (!contrastStroke || !image) {
        return theme.foreground
      }

      return contrastStrokeAt(image, x, y, bounds, size) ?? theme.foreground
    })
  }, [contrastStroke, image, markers, size, theme.foreground, worldHeight, worldWidth])

  return (
    <Layer>
      {markers.map((marker, index) => {
        const colorId = marker.kind === 'anchor' ? anchorColor : tagColor
        return (
          <MarkerNode
            key={marker.id}
            id={marker.id}
            x={marker.nx * worldWidth}
            y={marker.ny * worldHeight}
            name={marker.name}
            style={style}
            size={size}
            fill={resolveMarkerFill(colorId)}
            stroke={strokes[index] ?? theme.foreground}
            ring={theme.ring}
            selected={marker.id === selectedId}
            pingToken={ping?.id === marker.id ? ping.token : 0}
          />
        )
      })}
    </Layer>
  )
}

function MarkerNode({
  id,
  x,
  y,
  name,
  style,
  size,
  fill,
  stroke,
  ring,
  selected,
  pingToken
}: {
  id: string
  x: number
  y: number
  name: string
  style: 'square' | 'circle'
  size: number
  fill: string
  stroke: string
  ring: string
  selected: boolean
  pingToken: number
}) {
  const strokeWidth = Math.max(2, Math.round(size / 8))
  const markerFill = selected ? darkenHex(fill) : fill
  const ink = inkOnFill(markerFill)
  const fontSize = Math.max(
    12,
    Math.min(Math.round(size * 0.7), Math.round((size * 1.6) / Math.max(name.length, 1)))
  )

  return (
    <Group deviceId={id}>
      <PingRing key={pingToken} x={x} y={y} size={size} token={pingToken} color={ring} />
      {selected ? (
        <SelectionRing
          x={x}
          y={y}
          size={size}
          style={style}
          color={fill}
          strokeWidth={strokeWidth}
        />
      ) : null}
      {style === 'square' ? (
        <Rect
          key={`square-${size}`}
          x={x}
          y={y}
          offsetX={size}
          offsetY={size}
          width={size * 2}
          height={size * 2}
          cornerRadius={Math.max(4, Math.round(size / 6))}
          fill={markerFill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      ) : (
        <Circle
          key={`circle-${size}`}
          x={x}
          y={y}
          radius={size}
          fill={markerFill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      )}
      <Text
        x={x}
        y={y}
        offsetX={size}
        offsetY={fontSize / 2}
        width={size * 2}
        text={name}
        align="center"
        fontSize={fontSize}
        fontFamily={MARKER_FONT}
        fill={ink}
      />
    </Group>
  )
}

function SelectionRing({
  x,
  y,
  size,
  style,
  color,
  strokeWidth
}: {
  x: number
  y: number
  size: number
  style: 'square' | 'circle'
  color: string
  strokeWidth: number
}) {
  const pad = 8
  const width = strokeWidth + 2

  if (style === 'square') {
    const side = size * 2 + pad
    return (
      <Rect
        x={x}
        y={y}
        offsetX={side / 2}
        offsetY={side / 2}
        width={side}
        height={side}
        cornerRadius={Math.max(6, Math.round(size / 5))}
        stroke={color}
        strokeWidth={width}
      />
    )
  }

  return <Circle x={x} y={y} radius={size + pad / 2} stroke={color} strokeWidth={width} />
}

function PingRing({
  x,
  y,
  size,
  token,
  color
}: {
  x: number
  y: number
  size: number
  token: number
  color: string
}) {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (token === 0) {
      return
    }

    const pulseMs = 380
    const gapMs = 160
    const cycleMs = pulseMs + gapMs
    const totalMs = pulseMs * 2 + gapMs
    let active = true

    const stop = animateNumber(
      0,
      totalMs,
      totalMs,
      (elapsed) => {
        if (!active) {
          return
        }

        const cycle = Math.min(1, Math.floor(elapsed / cycleMs))
        const intoCycle = elapsed - cycle * cycleMs
        setProgress(intoCycle >= pulseMs ? 0 : intoCycle / pulseMs)
      },
      () => {
        if (active) {
          setProgress(0)
        }
      },
      'linear'
    )

    return () => {
      active = false
      stop()
    }
  }, [token])

  if (progress <= 0) {
    return null
  }

  return (
    <Circle
      x={x}
      y={y}
      radius={size + 6 + progress * size}
      stroke={color}
      strokeWidth={3}
      opacity={1 - progress}
      listening={false}
    />
  )
}
