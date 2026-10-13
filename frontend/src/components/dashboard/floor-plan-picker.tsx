import { ImageUp } from 'lucide-react'
import { useId, useRef, useState, type DragEvent } from 'react'

import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  FLOOR_PLAN_FILE_ACCEPT,
  pickFloorPlanFile,
  pickFloorPlanMap
} from '@/hooks/data/use-floor-plan'
import { useActiveMap } from '@/hooks/data/use-maps'
import { useSelection } from '@/hooks/data/use-selection'
import { cn } from '@/lib/utils'

export function FloorPlanPicker() {
  const inputRef = useRef<HTMLInputElement>(null)
  const selectId = useId()
  const [dragging, setDragging] = useState(false)
  const { selectedMapId } = useSelection()
  const { maps } = useActiveMap()
  const chosenMap = maps.data?.find((map) => map.id === selectedMapId)

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) {
      pickFloorPlanFile(file)
    }
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept={FLOOR_PLAN_FILE_ACCEPT}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) {
            pickFloorPlanFile(file)
          }
        }}
      />
      <button
        type="button"
        className={cn(
          'flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed px-3 py-4 text-center outline-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
          dragging && 'border-ring bg-muted/50'
        )}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <ImageUp aria-hidden className="size-5 text-muted-foreground" />
        <span className="text-sm font-medium">Upload new</span>
        <span className="text-xs text-muted-foreground">PNG, JPG or SVG</span>
      </button>
      {maps.data && maps.data.length > 0 ? (
        <>
          <div className="flex items-center gap-2 text-xs text-muted-foreground uppercase">
            <span aria-hidden className="h-px flex-1 bg-border" />
            or
            <span aria-hidden className="h-px flex-1 bg-border" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={selectId} className="font-normal">
              Choose existing map:
            </Label>
            <Select
              value={chosenMap?.id ?? ''}
              onValueChange={(mapId) => {
                const map = maps.data.find((item) => item.id === mapId)
                if (map) {
                  void pickFloorPlanMap(map)
                }
              }}
            >
              <SelectTrigger id={selectId} size="sm" className="w-full">
                <SelectValue className="min-w-0" placeholder="Select a map" />
              </SelectTrigger>
              <SelectContent>
                {maps.data.map((map) => (
                  <SelectItem key={map.id} value={map.id}>
                    <span className="truncate">
                      {map.name}
                      {map.has_image ? null : (
                        <span className="text-muted-foreground"> no image</span>
                      )}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {chosenMap ? (
              <p className="text-xs text-muted-foreground">
                {chosenMap.name} has no floor plan image.
              </p>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  )
}
