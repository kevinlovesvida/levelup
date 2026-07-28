import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BottomSheet } from './BottomSheet'
import { Icon } from './Icon'
import { StatTile } from './StatTile'
import { useData, useStore } from '../store/useStore'
import {
  dayOfWindow,
  goalBestStreak,
  goalOf,
  goalProgress,
  goalRate,
  trackOf,
} from '../lib/derive'

const HOLD_MS = 1600

/**
 * Deleting a goal is deliberately slow.
 *
 * Stage one does not argue — it shows what is actually there: the reason they wrote on day one,
 * the days they cleared, the best run they put together. Then it offers the three ways out that
 * keep the record before it offers the one that destroys it.
 *
 * Stage two is a press-and-hold, because on a phone a tap is not a decision.
 */
export function DeleteGoalSheet({
  goalId,
  open,
  onClose,
}: {
  goalId: string
  open: boolean
  onClose: () => void
}) {
  const d = useData()
  const navigate = useNavigate()
  const deleteGoal = useStore((s) => s.deleteGoal)
  const setGoalStatus = useStore((s) => s.setGoalStatus)
  const extendGoal = useStore((s) => s.extendGoal)

  const [stage, setStage] = useState<'reflect' | 'confirm'>('reflect')
  useEffect(() => {
    if (open) setStage('reflect')
  }, [open])

  const goal = goalOf(d, goalId)
  if (!goal) return null

  const track = trackOf(d, goal)
  const progress = goalProgress(d, goal)
  const best = goalBestStreak(d, goal)
  const rate = goalRate(d, goal, d.today)
  const day = dayOfWindow(goal, d.today)
  const entryCount = d.entries.filter((e) => e.goalId === goal.id).length
  const measurementCount = d.measurements.filter((m) => m.goalId === goal.id).length
  const taskCount = d.tasks.filter((t) => t.goalId === goal.id).length

  return (
    <BottomSheet open={open} onClose={onClose} label={stage === 'reflect' ? 'Before you delete' : 'Confirm delete'}>
      {stage === 'reflect' ? (
        <div style={{ padding: '6px 15px 0' }}>
          <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em' }}>
            Before you delete this
          </h2>
          <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>
            {goal.title} · day {day} of {goal.windowDays}
          </p>

          {goal.why && (
            <blockquote
              style={{
                background: track.tint,
                color: track.text,
                borderRadius: 16,
                padding: '12px 13px',
                marginTop: 13,
              }}
            >
              <div style={{ fontSize: 9, letterSpacing: '0.05em', textTransform: 'uppercase', opacity: 0.75 }}>
                You wrote this on day one
              </div>
              <p className="font-num" style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.4, marginTop: 5 }}>
                “{goal.why}”
              </p>
            </blockquote>
          )}

          <div className="flex" style={{ gap: 8, marginTop: 13 }}>
            <StatTile label="Days cleared" value={`${rate.completed}/${rate.scheduled}`} />
            <StatTile label="Best run" value={`${best}`} />
            <StatTile label="Progress" value={`${Math.round(progress.percent)}%`} />
          </div>

          <p style={{ fontSize: 11.5, lineHeight: 1.5, color: 'var(--muted)', marginTop: 13 }}>
            {encouragement(rate.percent, best, progress.percent, day)}
          </p>

          <div className="flex flex-col" style={{ gap: 8, marginTop: 16 }}>
            <button
              type="button"
              onClick={onClose}
              className="w-full font-medium text-white"
              style={{ background: 'var(--ember)', borderRadius: 14, padding: '14px 16px', fontSize: 13 }}
            >
              Keep going
            </button>
            <button
              type="button"
              onClick={() => {
                extendGoal(goal.id, 30)
                onClose()
              }}
              className="w-full bg-card font-medium"
              style={{ border: '1px solid var(--hairline-strong)', borderRadius: 14, padding: '13px 16px', fontSize: 13 }}
            >
              Give it 30 more days
            </button>
            <button
              type="button"
              onClick={() => {
                setGoalStatus(goal.id, 'closed')
                onClose()
                navigate('/goals')
              }}
              className="w-full bg-card font-medium"
              style={{ border: '1px solid var(--hairline-strong)', borderRadius: 14, padding: '13px 16px', fontSize: 13 }}
            >
              Close it out and keep the record
            </button>
            <button
              type="button"
              onClick={() => setStage('confirm')}
              className="flex w-full items-center justify-center"
              style={{ gap: 6, fontSize: 12, color: 'var(--danger-text)', padding: '10px 0' }}
            >
              <Icon name="trash" size={14} />
              Delete it permanently
            </button>
          </div>
        </div>
      ) : (
        <div style={{ padding: '6px 15px 0' }}>
          <button
            type="button"
            onClick={() => setStage('reflect')}
            className="flex items-center"
            style={{ gap: 5, fontSize: 11, color: 'var(--muted)', marginBottom: 10 }}
          >
            <Icon name="chevron-left" size={13} />
            Back
          </button>

          <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em' }}>
            Delete {goal.title}?
          </h2>

          <div
            className="flex"
            style={{
              gap: 10,
              background: 'var(--danger-tint)',
              color: 'var(--danger-text)',
              borderRadius: 16,
              padding: '12px 13px',
              marginTop: 12,
            }}
          >
            <Icon name="alert-triangle" size={15} className="mt-px shrink-0" />
            <div>
              <p style={{ fontSize: 11.5, lineHeight: 1.5 }}>
                This erases {entryCount} logged {entryCount === 1 ? 'entry' : 'entries'}
                {measurementCount > 0 && `, ${measurementCount} measurements`}, {taskCount}{' '}
                {taskCount === 1 ? 'task' : 'tasks'} and {day} days of history.
              </p>
              <p style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: 6, fontWeight: 500 }}>
                It cannot be undone. Closing it out instead keeps all of this.
              </p>
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <HoldToDelete
              onComplete={() => {
                deleteGoal(goal.id)
                onClose()
                navigate('/goals')
              }}
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full font-medium"
            style={{ fontSize: 12, color: 'var(--muted)', padding: '12px 0 4px' }}
          >
            Never mind, keep it
          </button>
        </div>
      )}
    </BottomSheet>
  )
}

function HoldToDelete({ onComplete }: { onComplete: () => void }) {
  const [holding, setHolding] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  const start = () => {
    setHolding(true)
    timer.current = window.setTimeout(() => {
      navigator.vibrate?.(30)
      onComplete()
    }, HOLD_MS)
  }
  const cancel = () => {
    setHolding(false)
    window.clearTimeout(timer.current)
  }

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <button
      type="button"
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      aria-label="Press and hold to delete this goal permanently"
      className="relative w-full overflow-hidden font-medium"
      style={{
        borderRadius: 14,
        padding: '14px 16px',
        fontSize: 13,
        background: 'var(--danger-tint)',
        color: 'var(--danger-text)',
        border: '1px solid var(--danger)',
        touchAction: 'none',
      }}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0"
        style={{
          width: holding ? '100%' : '0%',
          background: 'var(--danger)',
          transition: `width ${holding ? HOLD_MS : 180}ms linear`,
        }}
      />
      <span className="relative" style={{ color: holding ? '#fff' : 'var(--danger-text)' }}>
        {holding ? 'Keep holding…' : 'Press and hold to delete'}
      </span>
    </button>
  )
}

/** Honest rather than pleading — the numbers make the case, or they do not. */
function encouragement(ratePct: number, best: number, percent: number, day: number): string {
  if (percent >= 70) {
    return `You are ${Math.round(percent)}% of the way there. Deleting now throws away the hardest part, which you have already done.`
  }
  if (best >= 7) {
    return `You strung together ${best} days in a row on this. That is not someone who cannot do it — that is someone who lost the thread. A smaller daily task usually fixes it.`
  }
  if (ratePct >= 60) {
    return `You have hit ${ratePct}% of the days you scheduled. That is a real habit forming, ${day} days in.`
  }
  if (day <= 5) {
    return 'Five days is not enough to know anything yet. Most goals feel wrong in the first week.'
  }
  return `${ratePct}% of scheduled days over ${day} days. If the task is too big, shrink it rather than scrap the whole goal — a two-minute version you never skip beats this.`
}
