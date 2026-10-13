import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const SIDEBAR_STORAGE_KEY = 'ips-sidebar'

type SidebarState = {
  // Sections the user opened or closed, by section id. A section missing here keeps its default.
  sections: Record<string, boolean>
  // The open row of each list, by list id.
  rows: Record<string, string>
  setSectionOpen: (id: string, open: boolean) => void
  setOpenRow: (list: string, row: string) => void
}

export const useSidebarStore = create<SidebarState>()(
  persist(
    (set) => ({
      sections: {},
      rows: {},
      setSectionOpen: (id, open) => {
        set((state) => ({ sections: { ...state.sections, [id]: open } }))
      },
      setOpenRow: (list, row) => {
        set((state) => ({ rows: { ...state.rows, [list]: row } }))
      }
    }),
    { name: SIDEBAR_STORAGE_KEY }
  )
)
