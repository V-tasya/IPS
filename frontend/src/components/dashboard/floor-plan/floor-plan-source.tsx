import { FileImage, RefreshCw, X } from 'lucide-react'
import { useRef } from 'react'

import { CopyableValue } from '@/components/dashboard/copyable-value'
import { EditableName } from '@/components/dashboard/editable-name'
import { FloorPlanFileInput } from '@/components/dashboard/floor-plan/floor-plan-file-input'
import { FloorPlanPicker } from '@/components/dashboard/floor-plan/floor-plan-picker'
import { FloorPlanScale } from '@/components/dashboard/floor-plan/floor-plan-scale'
import { SidebarSection } from '@/components/dashboard/sidebar/sidebar-section'
import { Button } from '@/components/ui/button'
import {
  closeFloorPlan,
  FLOOR_PLAN_NAME_MAX_LENGTH,
  renameFloorPlan
} from '@/hooks/map/use-floor-plan'
import { formatMapDistance } from '@/lib/map/map-scale'
import { useFloorPlanStore } from '@/stores/data/floor-plan-store'
import { useMapCalibrationStore } from '@/stores/ui/map-calibration-store'
import { useSettingsStore } from '@/stores/ui/settings-store'

export function FloorPlanSource() {
  const inputRef = useRef<HTMLInputElement>(null)
  const source = useFloorPlanStore((state) => state.source)
  const calibration = useMapCalibrationStore((state) => state.calibration)
  const showDebugInfo = useSettingsStore((state) => state.showDebugInfo)

  return (
    <SidebarSection id="floorPlan" title="Floor plan">
      {source.kind === 'none' ? (
        <FloorPlanPicker />
      ) : (
        <div className="space-y-3">
          <FloorPlanFileInput ref={inputRef} />
          <div className="flex items-center gap-2 rounded-lg border py-1.5 pr-1 pl-2.5">
            <FileImage aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <EditableName
                value={source.name}
                label="Floor plan name"
                maxLength={FLOOR_PLAN_NAME_MAX_LENGTH}
                onRename={(name) => void renameFloorPlan(name)}
              />
              <p className="truncate font-mono text-xs text-muted-foreground tabular-nums">
                {calibration
                  ? `${formatMapDistance(source.naturalWidth, calibration)} × ${formatMapDistance(source.naturalHeight, calibration)}`
                  : `${source.naturalWidth} × ${source.naturalHeight} px`}
              </p>
              {showDebugInfo && source.mapId ? (
                <p className="flex text-xs text-muted-foreground">
                  <CopyableValue value={source.mapId} label="UUID" />
                </p>
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              title="Upload new"
              aria-label="Upload a new floor plan"
              onClick={() => inputRef.current?.click()}
            >
              <RefreshCw />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              title="Remove floor plan"
              aria-label="Remove floor plan"
              onClick={closeFloorPlan}
            >
              <X />
            </Button>
          </div>
          <FloorPlanScale />
        </div>
      )}
    </SidebarSection>
  )
}
