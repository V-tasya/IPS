import { SidebarSection } from '@/components/dashboard/sidebar-section'

export function RssiLegend() {
  return (
    <SidebarSection title="RSSI legend">
      <div className="space-y-2">
        <div
          aria-hidden
          className="h-3 w-full rounded-full bg-linear-to-r from-green-500 to-red-500"
        />
        <div className="flex items-start justify-between gap-4 text-xs">
          <div>
            <p className="font-medium">Strong</p>
            <p className="text-muted-foreground">-30 dBm</p>
          </div>
          <div className="text-right">
            <p className="font-medium">Weak</p>
            <p className="text-muted-foreground">-90 dBm</p>
          </div>
        </div>
      </div>
    </SidebarSection>
  )
}
