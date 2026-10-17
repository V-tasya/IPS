// `detail` is a value that tells apart things of the same name, like the end of a BSSID.
export function NameWithDetail({ name, detail }: { name: string; detail: string | null }) {
  return (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span className="truncate">{name}</span>
      {detail ? (
        <span className="shrink-0 font-mono font-normal text-muted-foreground">{detail}</span>
      ) : null}
    </span>
  )
}
