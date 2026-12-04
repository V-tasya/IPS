import type { ReactNode, Ref } from 'react'

import { AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { cn } from '@/lib/utils'

export function SidebarRow({
  value,
  header,
  children,
  ref
}: {
  value: string
  header: ReactNode
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}) {
  return (
    <AccordionItem
      ref={ref}
      value={value}
      className="rounded-md px-2 not-last:border-b-0 data-[state=open]:bg-muted/60"
    >
      <AccordionTrigger className="items-center gap-2 py-2.5 hover:no-underline">
        {header}
      </AccordionTrigger>
      {/* The primitive pins the content to the height measured when it opened, so rows
          added later were cut off. */}
      <AccordionContent className="h-auto">{children}</AccordionContent>
    </AccordionItem>
  )
}

export function DetailList({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-xs">{children}</dl>
  )
}

// A link-like button next to a detail's label, such as Change. It stays clickable inside the map
// popup, which lets the pointer through everywhere else.
export function DetailAction({
  children,
  onClick,
  disabled = false,
  title,
  tone = 'primary'
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  title?: string
  tone?: 'primary' | 'success'
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      className={cn(
        'pointer-events-auto cursor-pointer underline-offset-2 outline-none hover:underline focus-visible:underline disabled:cursor-default disabled:opacity-50 disabled:hover:no-underline',
        tone === 'success' ? 'text-emerald-600 dark:text-emerald-400' : 'text-primary'
      )}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

export function DetailItem({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center justify-end gap-1.5 text-right font-mono tabular-nums">
        {children}
      </dd>
    </>
  )
}
