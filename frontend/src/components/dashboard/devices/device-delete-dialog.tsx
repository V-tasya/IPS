import { useState } from 'react'

import { errorMessage } from '@/api/error'
import { DeviceType, type DeviceResponse } from '@/api/generated/model'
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
import { useDeviceMutations } from '@/hooks/api/use-devices'

export function DeviceDeleteDialog({ device }: { device: DeviceResponse }) {
  const [open, setOpen] = useState(false)
  const { deleteDevice } = useDeviceMutations()
  const deleting = deleteDevice.isPending
  const kind = device.type === DeviceType.anchor ? 'anchor' : 'tag'

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!deleting) {
          setOpen(next)
          deleteDevice.reset()
        }
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="destructive" size="sm">
          Delete
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            Delete <span className="font-mono">{device.name}</span>?
          </DialogTitle>
          <DialogDescription>
            This deletes the {kind} with its telemetry, positions and Wi-Fi readings, and takes it
            off every map. If it is still on, it comes back with its next message, without that
            history. It cannot be undone.
          </DialogDescription>
        </DialogHeader>
        {deleteDevice.error ? (
          <p className="text-sm text-destructive">{errorMessage(deleteDevice.error)}</p>
        ) : null}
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
            onClick={() =>
              deleteDevice.mutate({ deviceId: device.id }, { onSuccess: () => setOpen(false) })
            }
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
