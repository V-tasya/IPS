import { ChevronDown, type LucideIcon } from 'lucide-react'
import { animate } from 'motion'
import { useLayoutEffect, useRef, type ReactNode } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useSidebarStore } from '@/stores/ui/sidebar-store'

const SECTION_DURATION_S = 0.15

type SidebarSectionProps = {
  id: string
  title: string
  icon: LucideIcon
  defaultOpen?: boolean
  children: ReactNode
}

export function SidebarSection({
  id,
  title,
  icon: Icon,
  defaultOpen = true,
  children
}: SidebarSectionProps) {
  const open = useSidebarStore((state) => state.sections[id] ?? defaultOpen)
  const setSectionOpen = useSidebarStore((state) => state.setSectionOpen)
  const openOnMount = useRef(open)
  const outerRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<{ stop: () => void } | null>(null)

  useLayoutEffect(() => {
    if (!openOnMount.current && outerRef.current) {
      outerRef.current.style.height = '0px'
    }
  }, [])

  const toggle = () => {
    const outer = outerRef.current
    const inner = innerRef.current
    if (!outer || !inner) return

    cancelRef.current?.stop()

    const nextOpen = !open
    const from = outer.getBoundingClientRect().height
    const to = nextOpen ? inner.scrollHeight : 0

    // Motion owns height during the transition; React must not override it.
    outer.style.overflow = 'hidden'
    outer.style.height = `${from}px`
    setSectionOpen(id, nextOpen)

    const controls = animate(
      outer,
      { height: to },
      { duration: SECTION_DURATION_S, ease: 'easeOut' }
    )
    cancelRef.current = controls

    void controls.finished.then(() => {
      if (cancelRef.current === controls) {
        cancelRef.current = null
        // Let content reflow naturally once fully expanded.
        if (nextOpen) {
          outer.style.height = 'auto'
        }
      }
      return undefined
    })
  }

  return (
    <section className="border-b">
      <button
        type="button"
        aria-expanded={open}
        className="group/section flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-semibold transition-colors hover:bg-muted/50 sm:px-4 sm:py-3"
        onClick={toggle}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{title}</span>
        </span>
        <span
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
            'pointer-events-none'
          )}
        >
          <ChevronDown className="transition-transform duration-200 ease-out group-aria-expanded/section:rotate-180" />
        </span>
      </button>
      <div ref={outerRef} className="overflow-hidden">
        <div ref={innerRef} className="px-3 pt-1 pb-3 sm:px-4 sm:pt-1.5 sm:pb-4">
          {children}
        </div>
      </div>
    </section>
  )
}
