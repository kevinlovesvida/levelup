import { Icon } from './Icon'
import type { IconName } from './Icon'

export function InsightCard({
  variant = 'tint',
  icon = 'sparkles',
  label,
  body,
  meta,
  tint,
  text,
}: {
  variant?: 'tint' | 'dark'
  icon?: IconName
  label?: string
  body: string
  meta?: string
  /** Tint variant background — defaults to the ember tint. */
  tint?: string
  /** Tint variant foreground. */
  text?: string
}) {
  if (variant === 'dark') {
    return (
      <section
        style={{ background: 'var(--ink)', borderRadius: 20, padding: '14px 15px' }}
        aria-label={label ?? 'Insight'}
      >
        <div className="flex items-center gap-1.5" style={{ color: 'var(--ember-lift)' }}>
          <Icon name={icon} size={14} />
          {label && <span style={{ fontSize: 11, fontWeight: 500, letterSpacing: '0.01em' }}>{label}</span>}
        </div>
        <p style={{ fontSize: 11, lineHeight: 1.55, color: '#E8E1DC', marginTop: 8 }}>{body}</p>
        {meta && <p style={{ fontSize: 10, color: 'var(--muted)', marginTop: 8 }}>{meta}</p>}
      </section>
    )
  }

  const bg = tint ?? 'var(--ember-tint)'
  const fg = text ?? 'var(--ember-text)'
  return (
    <section
      style={{ background: bg, borderRadius: 20, padding: '13px 14px', color: fg }}
      aria-label={label ?? 'Insight'}
    >
      <div className="flex gap-2.5">
        <Icon name={icon} size={15} className="mt-px shrink-0" />
        <div>
          {label && <div style={{ fontSize: 10, fontWeight: 500, letterSpacing: '0.05em', textTransform: 'uppercase', opacity: 0.75 }}>{label}</div>}
          <p style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: label ? 4 : 0 }}>{body}</p>
        </div>
      </div>
    </section>
  )
}
