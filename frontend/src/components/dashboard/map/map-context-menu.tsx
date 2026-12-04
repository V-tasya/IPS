import type { DeviceResponse } from '@/api/generated/model'
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger
} from '@/components/ui/context-menu'

const itemClass = 'cursor-pointer'

export function MapContextMenuContent({
  anchors,
  scaled,
  measuring,
  onPlace,
  onMeasure,
  onClearMeasure
}: {
  anchors: DeviceResponse[]
  // An anchor is placed in meters, so the map needs a scale first.
  scaled: boolean
  measuring: boolean
  onPlace: (id: string) => void
  onMeasure: () => void
  onClearMeasure: () => void
}) {
  return (
    <ContextMenuContent>
      {scaled ? (
        <ContextMenuSub>
          <ContextMenuSubTrigger className={itemClass}>Place anchor</ContextMenuSubTrigger>
          <ContextMenuSubContent>
            {anchors.length === 0 ? (
              <ContextMenuItem disabled>No anchors</ContextMenuItem>
            ) : (
              anchors.map((anchor) => (
                <ContextMenuItem
                  key={anchor.id}
                  className={itemClass}
                  onSelect={() => onPlace(anchor.id)}
                >
                  <span className="font-mono">{anchor.name}</span>
                </ContextMenuItem>
              ))
            )}
          </ContextMenuSubContent>
        </ContextMenuSub>
      ) : (
        <ContextMenuItem disabled>Set the scale to place anchors</ContextMenuItem>
      )}
      <ContextMenuItem className={itemClass} onSelect={onMeasure}>
        Measure distance
      </ContextMenuItem>
      {measuring ? (
        <ContextMenuItem className={itemClass} onSelect={onClearMeasure}>
          Clear measurements
        </ContextMenuItem>
      ) : null}
    </ContextMenuContent>
  )
}
