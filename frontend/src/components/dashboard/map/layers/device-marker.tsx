import { Circle, Group, Rect, Text } from 'react-konva'

import { PingRing } from '@/components/dashboard/map/layers/ping-ring'
import { darkenHex, inkOnFill } from '@/lib/color'
import type { DeviceMarkerStyle } from '@/lib/map/device-marker'

const MARKER_FONT = 'Geist Mono Variable, ui-monospace, monospace'

export function DeviceMarker({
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
  style: DeviceMarkerStyle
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
  style: DeviceMarkerStyle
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
