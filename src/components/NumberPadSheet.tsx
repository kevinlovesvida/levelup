import { useEffect, useState } from 'react'
import { BottomSheet } from './BottomSheet'
import { Icon } from './Icon'
import { TrackDot } from './Chips'
import { fmt } from '../lib/derive'
import type { Track } from '../types'

/**
 * The single most-used interaction in the app. Never `<input type="number">` — the OS keyboard is
 * the wrong size, position and shape, and the common case (today is a hair off yesterday) should
 * be one tap on a recent-value chip.
 */
export function NumberPadSheet({
  open,
  onClose,
  title,
  goalName,
  track,
  unit,
  prefix,
  initialValue,
  previousValue,
  recentValues,
  onSave,
}: {
  open: boolean
  onClose: () => void
  title: string
  goalName: string
  track: Track
  unit?: string
  /** Rendered before the number — use '$' for money, where a trailing unit reads wrong. */
  prefix?: string
  initialValue?: number
  previousValue?: number
  recentValues: { label: string; value: number }[]
  onSave: (value: number) => void
}) {
  const [buffer, setBuffer] = useState('')

  useEffect(() => {
    if (open) setBuffer(initialValue != null ? `${initialValue}` : previousValue != null ? `${previousValue}` : '')
  }, [open, initialValue, previousValue])

  const numeric = Number(buffer)
  const valid = buffer !== '' && buffer !== '.' && Number.isFinite(numeric)
  const delta = valid && previousValue != null ? Math.round((numeric - previousValue) * 10) / 10 : null

  const press = (key: string) => {
    setBuffer((b) => {
      if (key === 'del') return b.slice(0, -1)
      if (key === '.') return b.includes('.') ? b : b === '' ? '0.' : b + '.'
      if (b === '0') return key
      if (b.replace('.', '').length >= 7) return b
      return b + key
    })
  }

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del']

  return (
    <BottomSheet open={open} onClose={onClose} label={title}>
      <div style={{ padding: '6px 15px 0' }}>
        <div className="flex items-center gap-1.5" style={{ fontSize: 10, color: track.text }}>
          <TrackDot color={track.base} />
          {goalName}
        </div>
        <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em', marginTop: 3 }}>
          {title}
        </h2>

        <div className="flex items-baseline justify-center" style={{ gap: 6, marginTop: 16 }}>
          <span
            className="font-num font-bold"
            style={{ fontSize: 50, letterSpacing: '-0.04em', color: buffer ? 'var(--ink)' : 'var(--muted-soft)' }}
          >
            {prefix}
            {buffer || '0'}
          </span>
          {unit && (
            <span className="font-num" style={{ fontSize: 19, fontWeight: 500, color: 'var(--muted)' }}>
              {unit}
            </span>
          )}
        </div>

        <div className="flex justify-center" style={{ minHeight: 24, marginTop: 4 }}>
          {delta !== null && delta !== 0 && (
            <span
              className="font-num inline-flex items-center rounded-full"
              style={{ background: track.tint, color: track.text, fontSize: 11, fontWeight: 500, padding: '4px 10px' }}
            >
              {delta < 0 ? '↓' : '↑'} {prefix}{fmt(Math.abs(delta))} from yesterday
            </span>
          )}
        </div>

        {recentValues.length > 0 && (
          <div className="flex flex-wrap justify-center" style={{ gap: 6, marginTop: 10 }}>
            {recentValues.map((r) => (
              <button
                key={`${r.label}-${r.value}`}
                type="button"
                onClick={() => setBuffer(`${r.value}`)}
                className="font-num"
                style={{
                  borderRadius: 999,
                  border: '1px solid var(--hairline)',
                  background: 'var(--paper)',
                  padding: '6px 11px',
                  fontSize: 11,
                  fontWeight: 500,
                  color: 'var(--ink)',
                }}
              >
                {r.label && <>{r.label} </>}
                <span style={{ color: r.label ? 'var(--muted)' : 'var(--ink)' }}>
                  {prefix}
                  {fmt(r.value)}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-3" style={{ gap: 6, marginTop: 14 }}>
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              aria-label={k === 'del' ? 'Backspace' : k}
              onClick={() => press(k)}
              className="font-num grid place-items-center font-medium"
              style={{ background: 'var(--paper)', borderRadius: 12, padding: '11px 0', fontSize: 17 }}
            >
              {k === 'del' ? <Icon name="backspace" size={18} /> : k}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={!valid}
          onClick={() => {
            onSave(numeric)
            onClose()
          }}
          className="w-full font-medium text-white"
          style={{
            background: 'var(--ember)',
            borderRadius: 14,
            padding: '14px 16px',
            fontSize: 13,
            marginTop: 12,
            opacity: valid ? 1 : 0.4,
          }}
        >
          Save
        </button>
      </div>
    </BottomSheet>
  )
}
