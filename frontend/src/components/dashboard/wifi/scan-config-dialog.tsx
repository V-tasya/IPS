import { useId, useMemo, useState } from 'react'

import { errorMessage } from '@/api/error'
import { setScanConfigBodyWifiNetworkIdsMax } from '@/api/generated/devices/devices.zod'
import type { DeviceResponse, WifiNetworkResponse } from '@/api/generated/model'
import { SidebarListState } from '@/components/dashboard/sidebar/sidebar-list-state'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  useScanConfig,
  useScanConfigMutation,
  useWifiNetworks
} from '@/hooks/api/use-wifi-networks'
import { wifiNetworkName } from '@/lib/wifi/networks'

function NetworkOption({
  networks,
  network,
  checked,
  disabled,
  onCheckedChange
}: {
  networks: WifiNetworkResponse[]
  network: WifiNetworkResponse
  checked: boolean
  disabled: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  const id = useId()
  const { name, detail } = wifiNetworkName(networks, network)

  return (
    <div className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-muted/60">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <Label
        htmlFor={id}
        className="min-w-0 flex-1 cursor-pointer justify-between gap-3 font-normal"
      >
        <span className="min-w-0 truncate">
          <span className={network.ssid ? undefined : 'text-muted-foreground italic'}>{name}</span>
          {detail ? (
            <span className="ml-1.5 font-mono text-xs text-muted-foreground">{detail}</span>
          ) : null}
        </span>
        <span className="shrink-0 font-mono text-xs text-muted-foreground">
          ch {network.channel}
        </span>
      </Label>
    </div>
  )
}

function ScanConfigForm({
  device,
  networks,
  initial,
  onDone
}: {
  device: DeviceResponse
  networks: WifiNetworkResponse[]
  initial: WifiNetworkResponse[]
  onDone: () => void
}) {
  const [selected, setSelected] = useState(() => new Set(initial.map((network) => network.id)))
  const save = useScanConfigMutation()
  const full = selected.size >= setScanConfigBodyWifiNetworkIdsMax

  const toggle = (networkId: string, checked: boolean) => {
    setSelected((current) => {
      const next = new Set(current)
      if (checked) {
        next.add(networkId)
      } else {
        next.delete(networkId)
      }
      return next
    })
  }

  const submit = () => {
    save.mutate(
      { deviceId: device.id, data: { wifi_network_ids: [...selected] } },
      { onSuccess: onDone }
    )
  }

  return (
    <form
      className="contents"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <ScrollArea className="-mx-2 max-h-72">
        {networks.map((network) => (
          <NetworkOption
            key={network.id}
            networks={networks}
            network={network}
            checked={selected.has(network.id)}
            disabled={full && !selected.has(network.id)}
            onCheckedChange={(checked) => toggle(network.id, checked)}
          />
        ))}
      </ScrollArea>
      <p className="text-xs text-muted-foreground">
        {selected.size === 0
          ? 'No filter: the tag reports every network.'
          : `${selected.size} of at most ${setScanConfigBodyWifiNetworkIdsMax} networks chosen.`}
      </p>
      {save.error ? (
        <p role="alert" className="text-xs text-destructive">
          {errorMessage(save.error)}
        </p>
      ) : null}
      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          className="sm:mr-auto"
          disabled={selected.size === 0}
          onClick={() => setSelected(new Set())}
        >
          Clear
        </Button>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
      </DialogFooter>
    </form>
  )
}

function ScanConfigContent({ device, onDone }: { device: DeviceResponse; onDone: () => void }) {
  const networks = useWifiNetworks()
  const config = useScanConfig(device.id)
  const items = useMemo(() => {
    if (!networks.data || !config.data) {
      return undefined
    }
    // Networks of the open map, plus the chosen ones seen only on other maps.
    const onMap = new Set(networks.data.map((network) => network.id))
    return [...networks.data, ...config.data.filter((network) => !onMap.has(network.id))]
  }, [config.data, networks.data])

  return (
    <SidebarListState
      items={items}
      error={networks.error ?? config.error}
      errorTitle="Could not load Wi-Fi networks"
      empty="No Wi-Fi networks scanned on this map yet. Scan with a tag pinned to it first."
      onRetry={() => {
        void networks.refetch()
        void config.refetch()
      }}
    >
      {items && config.data ? (
        <ScanConfigForm device={device} networks={items} initial={config.data} onDone={onDone} />
      ) : null}
    </SidebarListState>
  )
}

export function ScanConfigDialog({
  device,
  open,
  onOpenChange
}: {
  device: DeviceResponse
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Networks scanned by <span className="font-mono">{device.name}</span>
          </DialogTitle>
          <DialogDescription>
            The tag reports only the chosen networks. With none chosen it reports all of them.
          </DialogDescription>
        </DialogHeader>
        {open ? <ScanConfigContent device={device} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}
