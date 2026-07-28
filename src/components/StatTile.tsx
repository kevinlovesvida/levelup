export function StatTile({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  return (
    <div
      className="flex-1 border bg-card"
      style={{ borderRadius: 14, borderColor: 'var(--hairline)', padding: '10px 11px' }}
    >
      <div style={{ fontSize: 9, color: 'var(--muted)' }}>{label}</div>
      <div
        className="font-num font-bold"
        style={{ fontSize: 17, letterSpacing: '-0.02em', marginTop: 2, color: valueColor ?? 'var(--ink)' }}
      >
        {value}
      </div>
    </div>
  )
}
