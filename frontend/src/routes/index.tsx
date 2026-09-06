import { createFileRoute } from '@tanstack/react-router'

import { ThemeToggle } from '@/components/custom/theme-toggle'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/')({
  component: HomePage
})

function HomePage() {
  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center gap-4">
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">IPS</h1>
      <p className="text-muted-foreground">Hello World</p>
      <Button>Hello World</Button>
    </main>
  )
}
