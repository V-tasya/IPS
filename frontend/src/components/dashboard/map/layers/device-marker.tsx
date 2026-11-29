import type { Group as KonvaGroup } from 'konva/lib/Group'
import { useRef } from 'react'
import { Circle, Group, Rect } from 'react-konva'

import { MarkerLabel } from '@/components/dashboard/map/layers/marker-label'
import { PingRing } from '@/components/dashboard/map/layers/ping-ring'
import { useMarkerMotion } from '@/hooks/map/use-marker-motion'
import { darkenHex, inkOnFill } from '@/lib/color'
import type { DeviceMarkerStyle } from '@/lib/map/device-marker'

export function DeviceMarker({
  id,
  x,
  y,
  name,
  badge,
  style,
  size,
  fill,
  stroke,
  ring,
  selected,
  dimmed,
  pingToken,
  smooth,
  frame
}: {
  id: string
  x: number
  y: number
  name: string
  // Drawn on the top-right edge of the marker, such as the end of its MAC address.
  badge: string | null
  style: DeviceMarkerStyle
  size: number
  fill: string
  stroke: string
  ring: string
  selected: boolean
  dimmed: boolean
  pingToken: number
  smooth: boolean
  frame: string
}) {
  const group = useRef<KonvaGroup>(null)
  useMarkerMotion(group, id, x, y, smooth, frame)
  const strokeWidth = Math.max(2, Math.round(size / 8))
  const markerFill = selected ? darkenHex(fill) : fill
  const ink = inkOnFill(markerFill)
  const fontSize = Math.max(
    12,
    Math.min(Math.round(size * 0.7), Math.round((size * 1.6) / Math.max(name.length, 1)))
  )

  return (
    <Group ref={group} deviceId={id} opacity={dimmed && !selected ? 0.45 : 1}>
      <PingRing key={pingToken} x={0} y={0} size={size} token={pingToken} color={ring} />
      {selected ? (
        <SelectionRing size={size} style={style} color={fill} strokeWidth={strokeWidth} />
      ) : null}
      {style === 'square' ? (
        <Rect
          key={`square-${size}`}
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
          radius={size}
          fill={markerFill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      )}
      <MarkerLabel x={0} y={0} text={name} fontSize={fontSize} fill={ink} />
      {badge ? (
        <MarkerBadge
          text={badge}
          size={size}
          style={style}
          fill={markerFill}
          stroke={stroke}
          ink={ink}
          strokeWidth={strokeWidth}
        />
      ) : null}
    </Group>
  )
}

// Half inside the marker and half outside, at its top-right corner.
function MarkerBadge({
  text,
  size,
  style,
  fill,
  stroke,
  ink,
  strokeWidth
}: {
  text: string
  size: number
  style: DeviceMarkerStyle
  fill: string
  stroke: string
  ink: string
  strokeWidth: number
}) {
  const fontSize = Math.max(10, Math.round(size * 0.42))
  const width = Math.round(fontSize * 2.9)
  const height = Math.round(fontSize * 1.5)
  // The corner of a square, or the point of a circle at 45 degrees.
  const corner = style === 'square' ? size : size * Math.SQRT1_2

  return (
    <Group x={corner} y={-corner}>
      <Rect
        offsetX={width / 2}
        offsetY={height / 2}
        width={width}
        height={height}
        cornerRadius={Math.max(2, Math.round(height / 4))}
        fill={fill}
        stroke={stroke}
        strokeWidth={Math.max(1, strokeWidth - 1)}
      />
      <MarkerLabel x={0} y={0} text={text} fontSize={fontSize} fill={ink} />
    </Group>
  )
}

function SelectionRing({
  size,
  style,
  color,
  strokeWidth
}: {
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

  return <Circle radius={size + pad / 2} stroke={color} strokeWidth={width} />
}
