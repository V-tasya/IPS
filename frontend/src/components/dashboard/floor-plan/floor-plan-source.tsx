import { FolderOpen, ImageUp, MapIcon } from 'lucide-react'
import { useRef } from 'react'

import { CopyableValue } from '@/components/dashboard/copyable-value'
import { EditableName } from '@/components/dashboard/editable-name'
import { FloorPlanDeleteDialog } from '@/components/dashboard/floor-plan/floor-plan-delete-dialog'
import { FloorPlanFileInput } from '@/components/dashboard/floor-plan/floor-plan-file-input'
import { FloorPlanPicker } from '@/components/dashboard/floor-plan/floor-plan-picker'
import { FloorPlanScale } from '@/components/dashboard/floor-plan/floor-plan-scale'
import { DetailItem, DetailList } from '@/components/dashboard/sidebar/sidebar-row'
import { SidebarSection } from '@/components/dashboard/sidebar/sidebar-section'
import { Button } from '@/components/ui/button'
import {
  closeFloorPlan,
  FLOOR_PLAN_NAME_MAX_LENGTH,
  renameFloorPlan
} from '@/hooks/map/use-floor-plan'
import { useStartCalibration } from '@/hooks/map/use-start-calibration'
import { EMPTY_VALUE } from '@/lib/format'
import { formatMapDistance, formatPixelsPerUnit } from '@/lib/map/map-scale'
import { useFloorPlanStore } from '@/stores/data/floor-plan-store'
import { useMapCalibrationStore } from '@/stores/ui/map-calibration-store'
import { useSettingsStore } from '@/stores/ui/settings-store'

export function FloorPlanSource() {
  const inputRef = useRef<HTMLInputElement>(null)
  const source = useFloorPlanStore((state) => state.source)
  const calibration = useMapCalibrationStore((state) => state.calibration)
  const calibrating = useMapCalibrationStore((state) => state.picking || state.end !== null)
  const startCalibration = useStartCalibration()
  const showDebugInfo = useSettingsStore((state) => state.showDebugInfo)

  return (
    <SidebarSection id="floorPlan" title="Floor plan" icon={MapIcon}>
      {source.kind === 'none' ? (
        <FloorPlanPicker />
      ) : (
        <div className="space-y-3">
          <FloorPlanFileInput ref={inputRef} />
          <div className="flex items-center gap-1">
            <div className="min-w-0 flex-1">
              <EditableName
                value={source.name}
                label="Floor plan name"
                maxLength={FLOOR_PLAN_NAME_MAX_LENGTH}
                onRename={(name) => void renameFloorPlan(name)}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              title="Upload new floor plan"
              aria-label="Upload a new floor plan"
              onClick={() => inputRef.current?.click()}
            >
              <ImageUp />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              title="Load another floor plan"
              aria-label="Load another floor plan"
              onClick={closeFloorPlan}
            >
              <FolderOpen />
            </Button>
            {source.mapId ? (
              <FloorPlanDeleteDialog mapId={source.mapId} name={source.name} />
            ) : null}
          </div>
          <DetailList>
            <DetailItem label="Size">
              {calibration
                ? `${formatMapDistance(source.naturalWidth, calibration)} × ${formatMapDistance(source.naturalHeight, calibration)}`
                : `${source.naturalWidth} × ${source.naturalHeight} px`}
            </DetailItem>
            <DetailItem
              label={
                <span className="flex items-baseline gap-2">
                  Scale
                  {calibrating ? null : (
                    <button
                      type="button"
                      className="cursor-pointer text-primary underline-offset-2 outline-none hover:underline focus-visible:underline"
                      onClick={startCalibration}
                    >
                      {calibration ? 'Change' : 'Set'}
                    </button>
                  )}
                </span>
              }
            >
              {calibration ? (
                formatPixelsPerUnit(calibration)
              ) : (
                <span className="font-sans font-medium text-destructive">Not set</span>
              )}
            </DetailItem>
          </DetailList>
          {calibration || calibrating ? null : (
            <p className="text-xs text-destructive">
              Without a scale, distances are in pixels. Set it by marking a known distance on the
              map.
            </p>
          )}
          <FloorPlanScale />
          {showDebugInfo ? (
            <DetailList>
              <DetailItem label="UUID">
                {source.mapId ? <CopyableValue value={source.mapId} label="UUID" /> : EMPTY_VALUE}
              </DetailItem>
            </DetailList>
          ) : null}
        </div>
      )}
    </SidebarSection>
  )
}
