import { errorMessage } from '@/api/error'
import { MAP_OVERLAY_SURFACE } from '@/components/dashboard/map/map-overlay-styles'
import { Button } from '@/components/ui/button'
import { useDeleteMapWifiScans } from '@/hooks/api/use-maps'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useScanDeleteStore } from '@/stores/ui/scan-delete-store'

function scansLabel(count: number) {
  return count === 1 ? '1 scan' : `${count} scans`
}

// Over the map while scans are picked for deleting: how many are picked, Delete and Cancel.
export function ScanDeleteBar({
  offsetLeft = 0,
  offsetRight = 0
}: {
  offsetLeft?: number
  offsetRight?: number
}) {
  const mapId = useScanDeleteStore((state) => state.mapId)
  const selected = useScanDeleteStore((state) => state.selected)
  const cancel = useScanDeleteStore((state) => state.cancel)
  const deleteScans = useDeleteMapWifiScans()
  const ids = Object.keys(selected)

  const onDelete = () => {
    if (!mapId || ids.length === 0) {
      return
    }
    deleteScans.mutate(
      { mapId, data: { ids } },
      {
        onSuccess: () => {
          toast.success(`Deleted ${scansLabel(ids.length)}`)
          cancel()
        },
        onError: (error) => toast.error(`Could not delete the scans: ${errorMessage(error)}`)
      }
    )
  }

  return (
    <div
      className="pointer-events-none absolute top-3 z-20 flex justify-center px-3 sm:top-4"
      style={{ left: offsetLeft, right: offsetRight }}
    >
      <div
        role="toolbar"
        aria-label="Delete scans"
        className={cn(
          'pointer-events-auto flex max-w-full flex-wrap items-center gap-x-3 gap-y-2 rounded-lg px-3 py-2 text-sm',
          MAP_OVERLAY_SURFACE
        )}
      >
        <p className="min-w-0">
          <span className="font-medium">
            {ids.length === 0 ? 'Pick scans to delete' : `${scansLabel(ids.length)} picked`}
          </span>
          <span className="block text-xs text-muted-foreground">
            Click dots or drag over an area. Esc cancels.
          </span>
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={cancel}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={ids.length === 0 || deleteScans.isPending}
            onClick={onDelete}
          >
            Delete
          </Button>
        </div>
      </div>
    </div>
  )
}
