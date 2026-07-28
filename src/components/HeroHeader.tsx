import type { ReactNode } from 'react'

export const HERO_GRADIENT = 'linear-gradient(160deg, #FF9152 0%, #FF5A2B 60%, #F0356B 100%)'

/**
 * Three header treatments encode altitude:
 *   ember → the now (Today, onboarding) · track → one part of your life · ink → the whole record
 */
export function HeroHeader({
  variant,
  trackColor,
  children,
  className = '',
  style,
}: {
  variant: 'ember' | 'track' | 'ink'
  trackColor?: string
  children: ReactNode
  className?: string
  style?: React.CSSProperties
}) {
  const background =
    variant === 'ember' ? HERO_GRADIENT : variant === 'ink' ? 'var(--ink)' : (trackColor ?? 'var(--ink)')

  return (
    <header
      className={`text-white ${className}`}
      style={{
        background,
        borderRadius: '0 0 26px 26px',
        padding: '14px 15px 18px',
        paddingTop: 'max(14px, env(safe-area-inset-top))',
        ...style,
      }}
    >
      {children}
    </header>
  )
}
