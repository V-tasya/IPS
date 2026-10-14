export function NameWithDetail({ name, detail }: { name: string; detail: string | null }) {
  return (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span className="truncate">{name}</span>
      {detail ? <span className="shrink-0 font-normal text-muted-foreground">{detail}</span> : null}
    </span>
  )
}
