import { useMapLayers } from '@/hooks/ui/use-map-layers'

export function FloorPlanViewer() {
  const { layers, visible } = useMapLayers()
  const visibleLayers = layers.filter((layer) => visible[layer.id])

  return (
    <section
      aria-label="Floor plan viewer"
      className="flex h-full min-h-0 min-w-0 items-center justify-center bg-muted/30 p-6"
    >
      <div className="max-w-sm space-y-2 text-center">
        <p className="font-medium tracking-tight">Floor plan viewer</p>
        <p className="text-sm text-muted-foreground">
          Top-down building and rooms. Heatmap overlay comes later.
        </p>
        <p className="text-xs text-muted-foreground">
          {visibleLayers.length > 0
            ? `Visible: ${visibleLayers.map((layer) => layer.label).join(', ')}`
            : 'All layers hidden'}
        </p>
      </div>
    </section>
  )
}
