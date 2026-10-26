import type { DeviceResponse } from '@/api/generated/model'
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger
} from '@/components/ui/context-menu'
import { deviceLabel } from '@/lib/devices'

const itemClass = 'cursor-pointer'

export function MapContextMenuContent({
  anchors,
  measuring,
  onPlace,
  onMeasure,
  onClearMeasure
}: {
  anchors: DeviceResponse[]
  measuring: boolean
  onPlace: (id: string) => void
  onMeasure: () => void
  onClearMeasure: () => void
}) {
  return (
    <ContextMenuContent>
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
                <span className="font-mono">{deviceLabel(anchor)}</span>
              </ContextMenuItem>
            ))
          )}
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ContextMenuItem className={itemClass} onSelect={onMeasure}>
        Measure distance
      </ContextMenuItem>
      {measuring ? (
        <ContextMenuItem className={itemClass} onSelect={onClearMeasure}>
          Clear measurement
        </ContextMenuItem>
      ) : null}
    </ContextMenuContent>
  )
}
