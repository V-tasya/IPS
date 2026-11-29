import type { Ref } from 'react'

import { pickFloorPlanFile } from '@/hooks/map/use-floor-plan'

const FILE_ACCEPT = '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml'

// Hidden: a button of the caller opens it through the ref.
export function FloorPlanFileInput({
  ref,
  onPick
}: {
  ref: Ref<HTMLInputElement>
  onPick?: () => void
}) {
  return (
    <input
      ref={ref}
      type="file"
      accept={FILE_ACCEPT}
      className="hidden"
      onChange={(event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) {
          pickFloorPlanFile(file)
          onPick?.()
        }
      }}
    />
  )
}
