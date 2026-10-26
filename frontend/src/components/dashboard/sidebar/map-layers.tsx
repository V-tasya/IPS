import { Layers } from 'lucide-react'

import { LabeledSwitch } from '@/components/common/labeled-switch'
import { SidebarSection } from '@/components/dashboard/sidebar/sidebar-section'
import { useMapLayers } from '@/hooks/map/use-map-layers'

export function MapLayers() {
  const { layers, visible, setLayerVisible } = useMapLayers()

  return (
    <SidebarSection id="layers" title="Layers" icon={Layers}>
      <ul className="space-y-3">
        {layers.map((layer) => (
          <li key={layer.id}>
            <LabeledSwitch
              size="sm"
              id={`layer-${layer.id}`}
              label={layer.label}
              ariaLabel={`Toggle ${layer.label} layer`}
              checked={visible[layer.id]}
              onChange={(checked) => setLayerVisible(layer.id, checked)}
            />
          </li>
        ))}
      </ul>
    </SidebarSection>
  )
}
