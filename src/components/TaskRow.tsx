import { motion, useReducedMotion } from 'framer-motion'
import type { Goal, Task, Track } from '../types'
import { Icon } from './Icon'
import { TrackDot } from './Chips'
import { formatTime } from '../lib/date'

export function TaskRow({
  task,
  goal,
  track,
  done,
  value,
  onToggle,
  onLog,
}: {
  task: Task
  goal: Goal
  track: Track
  done: boolean
  value?: number
  onToggle: () => void
  onLog: () => void
}) {
  const reduced = useReducedMotion()
  const time = formatTime(task.timeOfDay)

  return (
    <div
      className="flex items-center border bg-card"
      style={{
        borderRadius: 16,
        borderColor: 'var(--hairline)',
        padding: 11,
        gap: 9,
        opacity: done ? 0.62 : 1,
        transition: 'opacity 200ms ease-out',
      }}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`${task.title} — ${goal.title}`}
        onClick={onToggle}
        className="grid shrink-0 place-items-center"
        style={{
          width: 22,
          height: 22,
          borderRadius: 8,
          background: done ? track.base : 'transparent',
          border: done ? `1.5px solid ${track.base}` : '1.5px solid var(--hairline-strong)',
          color: '#fff',
          transition: 'background 200ms ease-out, border-color 200ms ease-out',
        }}
      >
        {done && (
          <motion.span
            initial={reduced ? false : { scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 18 }}
            className="grid place-items-center"
          >
            <Icon name="check" size={13} strokeWidth={2.6} />
          </motion.span>
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div
          style={{
            fontSize: 12,
            fontWeight: 500,
            textDecoration: done ? 'line-through' : 'none',
          }}
          className="truncate"
        >
          {task.title}
        </div>
        <div className="flex items-center gap-1.5 truncate" style={{ fontSize: 10, color: 'var(--muted)', marginTop: 2 }}>
          <TrackDot color={track.base} />
          <span className="truncate">{goal.title}</span>
          {time && <span style={{ color: 'var(--muted-soft)' }}>· {time}</span>}
        </div>
      </div>

      {task.kind === 'log' && (
        <button
          type="button"
          onClick={onLog}
          className="font-num shrink-0 font-semibold"
          style={{
            background: track.tint,
            color: track.text,
            borderRadius: 999,
            padding: '5px 11px',
            fontSize: 11,
          }}
        >
          {done && value != null ? value : 'Log'}
        </button>
      )}
    </div>
  )
}
