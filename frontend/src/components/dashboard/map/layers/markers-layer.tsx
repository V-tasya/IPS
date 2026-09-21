import { Circle, Label, Layer, Tag, Text } from 'react-konva'

import type { MapSize } from '@/hooks/ui/use-map-viewport'
import type { MapTheme } from '@/lib/map/map-theme'

export type MapMarker = {
  id: string
  name: string
  kind: 'anchor' | 'tag'
  nx: number
  ny: number
  rssi: number
}

const MOCK_MARKERS: MapMarker[] = [
  { id: 'a1', name: 'A1', kind: 'anchor', nx: 0.22, ny: 0.28, rssi: -42 },
  { id: 'a2', name: 'A2', kind: 'anchor', nx: 0.72, ny: 0.3, rssi: -55 },
  { id: 'a3', name: 'A3', kind: 'anchor', nx: 0.5, ny: 0.72, rssi: -61 },
  { id: 't1', name: 'T1', kind: 'tag', nx: 0.38, ny: 0.48, rssi: -48 },
  { id: 't2', name: 'T2', kind: 'tag', nx: 0.62, ny: 0.58, rssi: -73 }
]

const MARKER_RADIUS = 14

export function MarkersLayer({
  world,
  showAnchors,
  showTags,
  theme
}: {
  world: MapSize
  showAnchors: boolean
  showTags: boolean
  theme: MapTheme
}) {
  const markers = MOCK_MARKERS.filter((marker) =>
    marker.kind === 'anchor' ? showAnchors : showTags
  )

  return (
    <Layer listening={false}>
      {markers.map((marker) => {
        const x = marker.nx * world.width
        const y = marker.ny * world.height
        const colors = marker.kind === 'anchor' ? theme.anchor : theme.tag

        return (
          <MarkerNode
            key={marker.id}
            x={x}
            y={y}
            name={marker.name}
            fill={colors.fill}
            stroke={colors.stroke}
            labelFill={theme.label.fill}
            labelBackground={theme.label.background}
          />
        )
      })}
    </Layer>
  )
}

function MarkerNode({
  x,
  y,
  name,
  fill,
  stroke,
  labelFill,
  labelBackground
}: {
  x: number
  y: number
  name: string
  fill: string
  stroke: string
  labelFill: string
  labelBackground: string
}) {
  return (
    <>
      <Circle
        x={x}
        y={y}
        radius={MARKER_RADIUS}
        fill={fill}
        stroke={stroke}
        strokeWidth={3}
        listening={false}
      />
      <Label x={x + MARKER_RADIUS + 2} y={y} listening={false}>
        <Tag
          fill={labelBackground}
          pointerDirection="left"
          pointerWidth={8}
          pointerHeight={8}
          lineJoin="round"
          cornerRadius={4}
          listening={false}
        />
        <Text
          text={name}
          fontSize={14}
          fontFamily="Geist Mono Variable, ui-monospace, monospace"
          padding={7}
          fill={labelFill}
          listening={false}
        />
      </Label>
    </>
  )
}
