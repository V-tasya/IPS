import { useEffect, useRef, useState } from 'react'

import { Input } from '@/components/ui/input'
import { focusAtEnd } from '@/lib/utils'

function NameInput({
  initial,
  label,
  maxLength,
  onDone
}: {
  initial: string
  label: string
  maxLength: number
  onDone: (name: string | null) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const finished = useRef(false)
  const [draft, setDraft] = useState(initial)

  useEffect(() => {
    focusAtEnd(inputRef.current)
  }, [])

  // Escape removes the input, which also blurs it. Only the first of the two counts.
  const finish = (name: string | null) => {
    if (!finished.current) {
      finished.current = true
      onDone(name)
    }
  }

  return (
    <Input
      ref={inputRef}
      aria-label={label}
      className="h-6 px-1.5 text-sm"
      value={draft}
      maxLength={maxLength}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => finish(draft)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          finish(draft)
        } else if (event.key === 'Escape') {
          finish(null)
        }
      }}
    />
  )
}

export function EditableName({
  value,
  label,
  maxLength,
  onRename
}: {
  value: string
  label: string
  maxLength: number
  onRename: (name: string) => void
}) {
  const [editing, setEditing] = useState(false)

  if (editing) {
    return (
      <NameInput
        initial={value}
        label={label}
        maxLength={maxLength}
        onDone={(name) => {
          setEditing(false)
          const trimmed = name?.trim()
          if (trimmed && trimmed !== value) {
            onRename(trimmed)
          }
        }}
      />
    )
  }

  return (
    <button
      type="button"
      title={`${value} (click to rename)`}
      aria-label={`${label}: ${value}`}
      className="block max-w-full cursor-pointer truncate border-b border-transparent text-left text-sm leading-tight font-medium outline-none hover:border-current focus-visible:border-current"
      onClick={() => setEditing(true)}
    >
      {value}
    </button>
  )
}
