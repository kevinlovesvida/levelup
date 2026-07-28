import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

export function ProgressRing({
  size = 52,
  percent,
  color,
  trackColor = 'var(--ember-track)',
  strokeWidth,
  label,
  labelColor,
  labelSize,
}: {
  size?: number
  percent: number
  color: string
  trackColor?: string
  strokeWidth?: number
  /** Text in the middle. Pass null for a bare ring. */
  label?: string | null
  labelColor?: string
  labelSize?: number
}) {
  const reduced = useReducedMotion()
  const [drawn, setDrawn] = useState(reduced ? percent : 0)

  useEffect(() => {
    if (reduced) {
      setDrawn(percent)
      return
    }
    const id = requestAnimationFrame(() => setDrawn(percent))
    return () => cancelAnimationFrame(id)
  }, [percent, reduced])

  const sw = strokeWidth ?? Math.max(4, Math.round(size * 0.095))
  const r = (size - sw) / 2
  const c = 2 * Math.PI * r
  const filled = (Math.max(0, Math.min(100, drawn)) / 100) * c
  const text = label === undefined ? `${Math.round(percent)}%` : label

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={`${Math.round(percent)} percent complete`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={sw} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${c - filled}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: reduced ? 'none' : 'stroke-dasharray 600ms cubic-bezier(0.16,1,0.3,1)' }}
        />
      </svg>
      {text !== null && (
        <span
          className="font-num absolute inset-0 grid place-items-center font-bold"
          style={{
            color: labelColor ?? color,
            fontSize: labelSize ?? Math.max(9, Math.round(size * 0.26)),
            letterSpacing: '-0.02em',
          }}
        >
          {text}
        </span>
      )}
    </div>
  )
}
