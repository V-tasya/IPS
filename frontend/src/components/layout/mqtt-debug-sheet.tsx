import { Bug, Pause, Play, Trash2 } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'

import type { MqttMessageResult } from '@/api/generated/model'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger
} from '@/components/ui/sheet'
import { useMqttDebugEvents } from '@/hooks/ws/use-mqtt-debug-events'
import { cn } from '@/lib/utils'
import { useMqttDebugStore, type MqttDebugEntry } from '@/stores/data/mqtt-debug-store'

const RESULT_LABELS: Record<MqttMessageResult, string> = {
  handled: 'Handled',
  unknown_topic: 'Unknown topic',
  invalid: 'Invalid',
  failed: 'Failed'
}

function formatTime(timestamp: string) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3
  })
}

function payloadText(entry: MqttDebugEntry) {
  return typeof entry.payload === 'string' ? entry.payload : JSON.stringify(entry.payload, null, 2)
}

function MessageRow({ entry }: { entry: MqttDebugEntry }) {
  const problem = entry.result === 'invalid' || entry.result === 'failed'

  return (
    <li className="border-b last:border-b-0">
      <details className="group">
        <summary className="flex cursor-pointer items-center gap-2 px-4 py-2 text-xs hover:bg-muted/50">
          <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
            {formatTime(entry.received_at)}
          </span>
          <span className="min-w-0 flex-1 truncate font-mono">{entry.mqtt_topic}</span>
          <span className={cn('shrink-0', problem ? 'text-destructive' : 'text-muted-foreground')}>
            {RESULT_LABELS[entry.result]}
          </span>
        </summary>
        <div className="space-y-2 px-4 pb-3">
          {entry.error ? (
            <p className="text-xs break-words whitespace-pre-wrap text-destructive">
              {entry.error}
            </p>
          ) : null}
          <pre className="overflow-x-auto rounded-md bg-muted p-2 font-mono text-xs">
            {payloadText(entry)}
          </pre>
        </div>
      </details>
    </li>
  )
}

// Mounted only while the sheet is open, so the backend sends MQTT messages only then.
function MqttDebugContent() {
  useMqttDebugEvents()
  const entries = useMqttDebugStore((state) => state.entries)
  const paused = useMqttDebugStore((state) => state.paused)
  const setPaused = useMqttDebugStore((state) => state.setPaused)
  const clear = useMqttDebugStore((state) => state.clear)
  const [filter, setFilter] = useState('')
  const query = useDeferredValue(filter.trim().toLowerCase())

  const shown = useMemo(
    () =>
      query === ''
        ? entries
        : entries.filter(
            (entry) =>
              entry.mqtt_topic.toLowerCase().includes(query) ||
              payloadText(entry).toLowerCase().includes(query)
          ),
    [entries, query]
  )

  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b px-4 pb-3">
        <Input
          type="search"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="Filter by topic or payload"
          aria-label="Filter MQTT messages"
          className="h-8"
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-8 shrink-0"
          onClick={() => setPaused(!paused)}
          aria-label={paused ? 'Resume' : 'Pause'}
          title={paused ? 'Resume' : 'Pause'}
        >
          {paused ? <Play /> : <Pause />}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-8 shrink-0"
          onClick={clear}
          aria-label="Clear messages"
          title="Clear"
        >
          <Trash2 />
        </Button>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        {shown.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
            {entries.length === 0
              ? paused
                ? 'Paused.'
                : 'Waiting for MQTT messages…'
              : 'No message matches the filter.'}
          </p>
        ) : (
          <ul aria-label="MQTT messages">
            {shown.map((entry) => (
              <MessageRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </ScrollArea>
      <p className="shrink-0 border-t px-4 py-2 text-xs text-muted-foreground">
        {shown.length === entries.length
          ? `${entries.length} messages`
          : `${shown.length} of ${entries.length} messages`}
        {paused ? ' · paused' : null}
      </p>
    </>
  )
}

// Every message the backend gets from the MQTT broker, valid or not, with what it did with it.
export function MqttDebugSheet() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Open MQTT messages"
          title="MQTT messages"
        >
          <Bug />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
      >
        <SheetHeader className="px-4 pt-4 pb-3 text-left">
          <SheetTitle>MQTT messages</SheetTitle>
          <SheetDescription>
            What the backend receives from the broker while this panel is open, newest first.
          </SheetDescription>
        </SheetHeader>
        <MqttDebugContent />
      </SheetContent>
    </Sheet>
  )
}
