import { useId, useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  cancelFloorPlanFile,
  confirmFloorPlanFile,
  FLOOR_PLAN_NAME_MAX_LENGTH
} from '@/hooks/data/use-floor-plan'
import { fileBaseName } from '@/lib/format'
import { useFloorPlanStore } from '@/stores/data/floor-plan-store'

function NameForm({ file }: { file: File }) {
  const inputId = useId()
  const [name, setName] = useState(() => fileBaseName(file.name))

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed) {
      void confirmFloorPlanFile(trimmed)
    }
  }

  return (
    <form className="contents" onSubmit={onSubmit}>
      <DialogHeader>
        <DialogTitle>Name the floor plan</DialogTitle>
        <DialogDescription className="truncate">{file.name}</DialogDescription>
      </DialogHeader>
      <div className="space-y-1.5">
        <Label htmlFor={inputId} className="font-normal">
          Name
        </Label>
        <Input
          id={inputId}
          value={name}
          maxLength={FLOOR_PLAN_NAME_MAX_LENGTH}
          required
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={cancelFloorPlanFile}>
          Cancel
        </Button>
        <Button type="submit" disabled={name.trim() === ''}>
          Upload
        </Button>
      </DialogFooter>
    </form>
  )
}

export function FloorPlanNameDialog() {
  const pendingFile = useFloorPlanStore((state) => state.pendingFile)

  return (
    <Dialog
      open={pendingFile !== null}
      onOpenChange={(open) => {
        if (!open) {
          cancelFloorPlanFile()
        }
      }}
    >
      <DialogContent className="sm:max-w-sm">
        {pendingFile ? (
          <NameForm key={`${pendingFile.name}-${pendingFile.lastModified}`} file={pendingFile} />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
