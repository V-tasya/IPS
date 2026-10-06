import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger
} from '@/components/ui/context-menu'
import { devicesByKind } from '@/lib/map/devices'

const itemClass = 'cursor-pointer'

export function MapContextMenuContent({
  measuring,
  onPlace,
  onMeasure,
  onClearMeasure
}: {
  measuring: boolean
  onPlace: (id: string) => void
  onMeasure: () => void
  onClearMeasure: () => void
}) {
  return (
    <ContextMenuContent>
      <ContextMenuSub>
        <ContextMenuSubTrigger className={itemClass}>Place device</ContextMenuSubTrigger>
        <ContextMenuSubContent>
          <ContextMenuLabel>Anchors</ContextMenuLabel>
          {devicesByKind('anchor').map((device) => (
            <ContextMenuItem
              key={device.id}
              className={itemClass}
              onSelect={() => onPlace(device.id)}
            >
              {device.name}
            </ContextMenuItem>
          ))}
          <ContextMenuSeparator />
          <ContextMenuLabel>Tags</ContextMenuLabel>
          {devicesByKind('tag').map((device) => (
            <ContextMenuItem
              key={device.id}
              className={itemClass}
              onSelect={() => onPlace(device.id)}
            >
              {device.name}
            </ContextMenuItem>
          ))}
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
