import { useRef, type ChangeEvent } from 'react'

import { FloorPlanScale } from '@/components/dashboard/floor-plan-scale'
import { SidebarSection } from '@/components/dashboard/sidebar-section'
import { Button } from '@/components/ui/button'
import { toast } from '@/hooks/ui/use-toast'
import { useFloorPlanStore } from '@/stores/data/floor-plan-store'

const MAP_FILE_ACCEPT = '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml'

function readImageSize(url: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image()
    image.addEventListener('load', () => {
      resolve({ width: image.naturalWidth, height: image.naturalHeight })
    })
    image.addEventListener('error', () => {
      reject(new Error('Could not read image'))
    })
    image.src = url
  })
}

export function FloorPlanSource() {
  const inputRef = useRef<HTMLInputElement>(null)
  const source = useFloorPlanStore((state) => state.source)
  const setImageSource = useFloorPlanStore((state) => state.setImageSource)
  const clearSource = useFloorPlanStore((state) => state.clearSource)

  const onFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }

    const url = URL.createObjectURL(file)
    try {
      const size = await readImageSize(url)
      if (size.width <= 0 || size.height <= 0) {
        throw new Error('Image has no size')
      }

      setImageSource({
        kind: 'image',
        url,
        name: file.name,
        naturalWidth: size.width,
        naturalHeight: size.height
      })
    } catch {
      URL.revokeObjectURL(url)
      toast.error('Could not load that map file')
    }
  }

  return (
    <SidebarSection title="Floor plan">
      <div className="space-y-3">
        <input
          ref={inputRef}
          type="file"
          accept={MAP_FILE_ACCEPT}
          className="hidden"
          onChange={onFileChange}
        />
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => inputRef.current?.click()}
        >
          Load map
        </Button>
        {source.kind === 'none' ? (
          <p className="text-xs text-muted-foreground">Load a PNG, JPG, or SVG floor plan.</p>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs text-muted-foreground" title={source.name}>
              {source.name}
            </p>
            <Button type="button" variant="ghost" size="xs" onClick={clearSource}>
              Clear
            </Button>
          </div>
        )}
        {source.kind === 'image' ? <FloorPlanScale /> : null}
      </div>
    </SidebarSection>
  )
}
