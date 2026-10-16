import { Shape } from 'react-konva'

import { useFontReady } from '@/hooks/ui/use-font-ready'

const FONT_FAMILY = '"Martian Mono Variable", ui-monospace, monospace'

// Centers the drawn glyphs on (x, y). Konva's Text centers the font's em box and the advance
// width instead, which leaves a short label like "A1" visibly off the middle of its marker.
export function MarkerLabel({
  x,
  y,
  text,
  fontSize,
  fill
}: {
  x: number
  y: number
  text: string
  fontSize: number
  fill: string
}) {
  const font = `${fontSize}px ${FONT_FAMILY}`
  const fontReady = useFontReady(font)

  return (
    <Shape
      key={fontReady ? 'font' : 'fallback'}
      x={x}
      y={y}
      listening={false}
      sceneFunc={(context) => {
        context.setAttr('font', font)
        context.setAttr('textAlign', 'left')
        context.setAttr('textBaseline', 'alphabetic')
        context.setAttr('fillStyle', fill)
        const ink = context.measureText(text)
        context.fillText(
          text,
          (ink.actualBoundingBoxLeft - ink.actualBoundingBoxRight) / 2,
          (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2
        )
      }}
    />
  )
}
