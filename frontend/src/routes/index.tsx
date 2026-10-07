import { createFileRoute } from '@tanstack/react-router'

import { DashboardLayout } from '@/components/dashboard/layout/dashboard-layout'
import { Navbar } from '@/components/layout/navbar'

export const Route = createFileRoute('/')({
  component: HomePage
})

function HomePage() {
  return (
    <div className="flex h-svh flex-col overflow-hidden">
      <Navbar />
      <DashboardLayout />
    </div>
  )
}
