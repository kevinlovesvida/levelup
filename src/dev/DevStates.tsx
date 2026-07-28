import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BottomSheet } from '../components/BottomSheet'
import { useStore } from '../store/useStore'
import type { DevState } from '../types'

export const DEV_STATES: { id: DevState; label: string; hint: string }[] = [
  { id: 'normal', label: 'Normal day', hint: '4 of 6 done, one goal behind pace' },
  { id: 'cleared', label: 'Day cleared', hint: 'Every task done — the inverted header' },
  { id: 'empty', label: 'Empty state', hint: 'No goals yet, first run' },
  { id: 'offline', label: 'Offline sync', hint: '3 changes queued, sync card in its offline form' },
  { id: 'behind', label: 'Behind pace', hint: 'Pending sync + the red status chip' },
]

/** Reads `?state=` once on mount so any screen is reachable by deep link. */
export function useDevStateFromUrl() {
  const [params, setParams] = useSearchParams()
  const setDevState = useStore((s) => s.setDevState)
  const applied = useRef<string | null>(null)

  useEffect(() => {
    const wanted = params.get('state')
    if (!wanted || applied.current === wanted) return
    if (!DEV_STATES.some((s) => s.id === wanted)) return
    applied.current = wanted
    setDevState(wanted as DevState)
    const next = new URLSearchParams(params)
    next.delete('state')
    setParams(next, { replace: true })
  }, [params, setParams, setDevState])
}

export function DevStateSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const devState = useStore((s) => s.devState)
  const setDevState = useStore((s) => s.setDevState)

  return (
    <BottomSheet open={open} onClose={onClose} label="Preview state">
      <div style={{ padding: '6px 15px 0' }}>
        <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em' }}>
          Preview state
        </h2>
        <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>
          Dev only. Also reachable as <span className="font-num">?state=cleared</span> on any route.
        </p>
        <div className="flex flex-col" style={{ gap: 6, marginTop: 12 }}>
          {DEV_STATES.map((s) => {
            const on = s.id === devState
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setDevState(s.id)
                  onClose()
                }}
                className="border text-left"
                style={{
                  borderRadius: 16,
                  borderColor: on ? 'var(--ember)' : 'var(--hairline)',
                  borderWidth: on ? 1.5 : 1,
                  background: on ? 'var(--ember-tint)' : 'var(--card)',
                  padding: '11px 13px',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 600, color: on ? 'var(--ember-text)' : 'var(--ink)' }}>
                  {s.label}
                </div>
                <div style={{ fontSize: 10.5, color: on ? 'var(--ember-text)' : 'var(--muted)', marginTop: 2 }}>
                  {s.hint}
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </BottomSheet>
  )
}

/** Long-press (or right-click) handler that opens the preview-state sheet. */
export function useLongPress(onTrigger: () => void, ms = 550) {
  const timer = useRef<number | undefined>(undefined)
  const start = () => {
    timer.current = window.setTimeout(onTrigger, ms)
  }
  const cancel = () => window.clearTimeout(timer.current)
  return {
    onPointerDown: start,
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault()
      cancel()
      onTrigger()
    },
  }
}
