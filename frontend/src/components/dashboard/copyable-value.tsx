import { toast } from '@/hooks/ui/use-toast'

export function CopyableValue({ value, label }: { value: string; label: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`${label} copied`)
    } catch {
      toast.error(`Could not copy the ${label}`)
    }
  }

  // A bottom border instead of an underline: an underline stops before the "…" of cut text.
  return (
    <button
      type="button"
      title={`${value} (click to copy)`}
      aria-label={`Copy ${label} ${value}`}
      className="min-w-0 cursor-pointer truncate border-b border-transparent font-mono leading-tight outline-none hover:border-current focus-visible:border-current"
      onClick={() => void copy()}
    >
      {value}
    </button>
  )
}
