export type Segment = { id: string; label: string; count?: number }

export function SegmentedControl({
  segments,
  value,
  onChange,
}: {
  segments: Segment[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div
      className="flex"
      role="tablist"
      style={{ background: 'var(--hairline)', borderRadius: 999, padding: 3, gap: 3 }}
    >
      {segments.map((s) => {
        const selected = s.id === value
        return (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(s.id)}
            className="flex-1"
            style={{
              borderRadius: 999,
              padding: '7px 8px',
              fontSize: 11,
              fontWeight: selected ? 600 : 500,
              background: selected ? 'var(--card)' : 'transparent',
              color: selected ? 'var(--ink)' : 'var(--muted)',
              transition: 'all 200ms ease-out',
            }}
          >
            {s.label}
            {s.count !== undefined && (
              <span className="font-num" style={{ marginLeft: 5, color: selected ? 'var(--muted)' : 'var(--muted-soft)' }}>
                {s.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
