import { Settings } from 'lucide-react'

import { LabeledSwitch } from '@/components/common/labeled-switch'
import { HeatmapSettings } from '@/components/settings/heatmap-settings'
import { MarkerSettings } from '@/components/settings/marker-settings'
import { MockSettings } from '@/components/settings/mock-settings'
import { PositioningSettings } from '@/components/settings/positioning-settings'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { useTheme } from '@/hooks/ui/use-theme'
import { useSettingsStore } from '@/stores/ui/settings-store'

export function SettingsDialog() {
  const { theme, setTheme } = useTheme()
  const showDebugInfo = useSettingsStore((state) => state.showDebugInfo)
  const setShowDebugInfo = useSettingsStore((state) => state.setShowDebugInfo)

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Open settings"
          title="Settings"
        >
          <Settings />
        </Button>
      </DialogTrigger>
      <DialogContent className="flex h-[min(85svh,40rem)] max-h-[min(85svh,40rem)] flex-col overflow-hidden sm:max-w-lg">
        <DialogHeader className="shrink-0">
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Application preferences.</DialogDescription>
        </DialogHeader>
        <ScrollArea className="min-h-0 flex-1">
          <div className="space-y-4 pr-3">
            <LabeledSwitch
              id="settings-dark-mode"
              label="Dark mode"
              ariaLabel="Toggle dark mode"
              checked={theme === 'dark'}
              onChange={(dark) => setTheme(dark ? 'dark' : 'light')}
            />
            <Separator />
            <MarkerSettings />
            <Separator />
            <HeatmapSettings />
            <Separator />
            <LabeledSwitch
              id="settings-debug-info"
              label="Show debug info"
              ariaLabel="Toggle debug info"
              checked={showDebugInfo}
              onChange={setShowDebugInfo}
            />
            {showDebugInfo ? (
              <>
                <Separator />
                <PositioningSettings />
              </>
            ) : null}
            <MockSettings />
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
