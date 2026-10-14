import { SidebarSection } from '@/components/dashboard/sidebar/sidebar-section'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useMapLayers } from '@/hooks/map/use-map-layers'

export function MapLayers() {
  const { layers, visible, setLayerVisible } = useMapLayers()

  return (
    <SidebarSection id="layers" title="Layers">
      <ul className="space-y-3">
        {layers.map((layer) => (
          <li key={layer.id} className="flex items-center justify-between gap-3">
            <Label htmlFor={`layer-${layer.id}`} className="flex-1 cursor-pointer font-normal">
              {layer.label}
            </Label>
            <Switch
              id={`layer-${layer.id}`}
              size="sm"
              checked={visible[layer.id]}
              onCheckedChange={(checked) => setLayerVisible(layer.id, checked)}
              aria-label={`Toggle ${layer.label} layer`}
            />
          </li>
        ))}
      </ul>
    </SidebarSection>
  )
}
