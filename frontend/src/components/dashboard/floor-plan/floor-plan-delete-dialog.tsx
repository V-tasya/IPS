import { Trash2 } from 'lucide-react'
import { useState } from 'react'

import { errorMessage } from '@/api/error'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { deleteFloorPlan } from '@/hooks/map/use-floor-plan'

export function FloorPlanDeleteDialog({ mapId, name }: { mapId: string; name: string }) {
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const onDelete = async () => {
    setDeleting(true)
    setError(null)
    try {
      await deleteFloorPlan(mapId)
      setOpen(false)
    } catch (caught) {
      setError(caught)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!deleting) {
          setOpen(next)
          setError(null)
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          title="Delete floor plan"
          aria-label="Delete floor plan"
        >
          <Trash2 />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogDescription>
            This deletes the floor plan with its image and every measurement taken on it, so its
            heatmaps are gone too. Anchors placed on it are taken off it. It cannot be undone.
          </DialogDescription>
        </DialogHeader>
        {error ? <p className="text-sm text-destructive">{errorMessage(error)}</p> : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={deleting}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={deleting}
            onClick={() => void onDelete()}
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
