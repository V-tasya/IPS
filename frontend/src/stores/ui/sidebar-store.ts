import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { readRecord, STORAGE_KEYS } from '@/lib/storage/keys'

type SidebarView = {
  // Sections the user opened or closed, by section id. A section missing here keeps its default.
  sections: Record<string, boolean>
  // The open row of each list, by list id.
  rows: Record<string, string>
}

type SidebarState = SidebarView & {
  setSectionOpen: (id: string, open: boolean) => void
  setOpenRow: (list: string, row: string) => void
}

function readEntries<T>(value: unknown, isValid: (item: unknown) => item is T) {
  const entries: Record<string, T> = {}
  for (const [key, item] of Object.entries(readRecord(value))) {
    if (isValid(item)) {
      entries[key] = item
    }
  }
  return entries
}

function readView(value: unknown): SidebarView {
  const raw = readRecord(value)

  return {
    sections: readEntries(raw.sections, (item) => typeof item === 'boolean'),
    rows: readEntries(raw.rows, (item) => typeof item === 'string')
  }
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
    {
      name: STORAGE_KEYS.viewSidebar,
      partialize: (state): SidebarView => ({ sections: state.sections, rows: state.rows }),
      merge: (persisted, current) => ({ ...current, ...readView(persisted) })
    }
  )
)
