import type { Track } from '../types'

export function TrackChip({ track, size = 'md' }: { track: Track; size?: 'sm' | 'md' }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full font-medium"
      style={{
        background: track.tint,
        color: track.text,
        fontSize: size === 'sm' ? 9 : 10,
        padding: size === 'sm' ? '2px 7px' : '3px 8px',
      }}
    >
      <span className="rounded-full" style={{ width: 5, height: 5, background: track.base }} />
      {track.name}
    </span>
  )
}

/** `variant: 'danger'` is the only red in the app — reserved for Behind pace. */
export function StatusChip({
  children,
  variant = 'neutral',
}: {
  children: React.ReactNode
  variant?: 'neutral' | 'danger'
}) {
  const danger = variant === 'danger'
  return (
    <span
      className="inline-flex items-center rounded-full font-medium"
      style={{
        background: danger ? 'var(--danger-tint)' : 'var(--paper)',
        color: danger ? 'var(--danger-text)' : 'var(--muted)',
        fontSize: 10,
        padding: '3px 8px',
      }}
    >
      {children}
    </span>
  )
}

export function TrackDot({ color, size = 5 }: { color: string; size?: number }) {
  return <span className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: color }} />
}
