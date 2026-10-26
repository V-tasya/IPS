import type { ReactNode, Ref } from 'react'

import { AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'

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
