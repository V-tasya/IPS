import { FolderOpen } from 'lucide-react'
import { useState } from 'react'

import { FloorPlanPicker } from '@/components/dashboard/floor-plan/floor-plan-picker'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'

// The open floor plan stays until another one is picked.
export function FloorPlanSwitchDialog({ mapId }: { mapId: string }) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          title="Load another floor plan"
          aria-label="Load another floor plan"
        >
          <FolderOpen />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Load another floor plan</DialogTitle>
          <DialogDescription>Upload a new image or open a saved floor plan.</DialogDescription>
        </DialogHeader>
        <FloorPlanPicker excludeMapId={mapId} onPick={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}
