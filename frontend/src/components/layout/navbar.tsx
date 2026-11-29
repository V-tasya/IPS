import { Link } from '@tanstack/react-router'
import { Menu } from 'lucide-react'
import { useState } from 'react'

import { MqttDebugSheet } from '@/components/layout/mqtt-debug-sheet'
import { SettingsDialog } from '@/components/settings/settings-dialog'
import { ThemeToggle } from '@/components/settings/theme-toggle'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger
} from '@/components/ui/sheet'
import { NAV_LINKS } from '@/lib/nav-links'
import { cn } from '@/lib/utils'
import { useSettingsStore } from '@/stores/ui/settings-store'

function NavLinks({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  return (
    <nav
      className={cn('flex flex-col gap-1 md:flex-row md:items-center md:gap-4', className)}
      aria-label="Main navigation"
    >
      {NAV_LINKS.map((link) => (
        <Link
          key={link.to}
          to={link.to}
          className="rounded-md px-2 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground md:px-0 md:py-0 md:hover:bg-transparent"
          onClick={onNavigate}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  )
}

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const showDebugInfo = useSettingsStore((state) => state.showDebugInfo)
  // Hamburger menu only appears when there are links to show.
  const hasNavLinks = NAV_LINKS.length > 0

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b px-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-4 md:gap-6">
        <h1 className="shrink-0 font-mono text-lg font-semibold tracking-tight">
          <Link
            to="/"
            className="rounded-sm outline-none hover:text-foreground/80 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            IPS - WiFi Analyzer
          </Link>
        </h1>
        {hasNavLinks ? (
          <>
            <NavLinks className="hidden md:flex" />
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="md:hidden"
                  aria-label="Open navigation menu"
                >
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[min(100%,18rem)] gap-0 p-0">
                <SheetHeader className="border-b px-4 py-3 text-left">
                  <SheetTitle>Navigation</SheetTitle>
                  <SheetDescription>Browse IPS sections</SheetDescription>
                </SheetHeader>
                <div className="p-2">
                  <NavLinks onNavigate={() => setMenuOpen(false)} />
                </div>
              </SheetContent>
            </Sheet>
          </>
        ) : null}
      </div>
      <div className="flex items-center gap-1">
        {showDebugInfo ? <MqttDebugSheet /> : null}
        <ThemeToggle />
        <SettingsDialog />
      </div>
    </header>
  )
}
