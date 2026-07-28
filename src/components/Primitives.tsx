import type { ReactNode } from 'react'
import { Icon } from './Icon'
import type { IconName } from './Icon'

export function SectionLabel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={className}
      style={{ fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--muted)' }}
    >
      {children}
    </div>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between">
      <h2 className="font-num font-bold" style={{ fontSize: 16, letterSpacing: '-0.02em' }}>
        {children}
      </h2>
      {right && <div style={{ fontSize: 11, color: 'var(--muted)' }}>{right}</div>}
    </div>
  )
}

export function DashedButton({
  children,
  onClick,
  className = '',
}: {
  children: ReactNode
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center justify-center gap-1.5 ${className}`}
      style={{
        border: '1px dashed var(--hairline-strong)',
        borderRadius: 16,
        padding: '13px 12px',
        color: 'var(--muted)',
        fontSize: 12,
        fontWeight: 500,
        background: 'transparent',
      }}
    >
      {children}
    </button>
  )
}

export function PrimaryButton({
  children,
  onClick,
  color = 'var(--ink)',
  type = 'button',
  disabled,
}: {
  children: ReactNode
  onClick?: () => void
  color?: string
  type?: 'button' | 'submit'
  disabled?: boolean
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="w-full font-medium text-white"
      style={{
        background: color,
        borderRadius: 14,
        padding: '14px 16px',
        fontSize: 13,
        opacity: disabled ? 0.4 : 1,
        transition: 'opacity 200ms ease-out',
      }}
    >
      {children}
    </button>
  )
}

export function SecondaryButton({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full bg-card font-medium"
      style={{
        border: '1px solid var(--hairline-strong)',
        borderRadius: 14,
        padding: '14px 16px',
        fontSize: 13,
      }}
    >
      {children}
    </button>
  )
}

export function EmptyState({
  icon = 'target',
  title,
  body,
  action,
}: {
  icon?: IconName
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div
      className="flex flex-col items-center text-center"
      style={{ border: '1px dashed var(--hairline-strong)', borderRadius: 20, padding: '32px 22px' }}
    >
      <div
        className="grid place-items-center"
        style={{ width: 44, height: 44, borderRadius: 16, background: 'var(--ember-tint)', color: 'var(--ember)' }}
      >
        <Icon name={icon} size={20} />
      </div>
      <h3 className="font-num font-bold" style={{ fontSize: 16, letterSpacing: '-0.02em', marginTop: 12 }}>
        {title}
      </h3>
      <p style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--muted)', marginTop: 5, maxWidth: 260 }}>{body}</p>
      {action && <div className="mt-4 w-full">{action}</div>}
    </div>
  )
}
