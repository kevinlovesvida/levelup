import { Link } from 'react-router-dom'
import type { Goal, Track } from '../types'
import { ProgressRing } from './ProgressRing'
import { StatusChip, TrackChip } from './Chips'
import type { GoalProgress } from '../lib/derive'

export function GoalCard({
  goal,
  track,
  progress,
  valueLine,
  statusLabel,
  behind,
  variant = 'list',
}: {
  goal: Goal
  track: Track
  progress: GoalProgress
  valueLine: string
  statusLabel: string
  behind?: boolean
  variant?: 'home' | 'list'
}) {
  return (
    <Link
      to={`/goals/${goal.id}`}
      className="flex items-center border bg-card"
      style={{
        borderRadius: 20,
        borderColor: 'var(--hairline)',
        padding: 13,
        gap: 12,
      }}
    >
      <ProgressRing
        size={variant === 'home' ? 46 : 52}
        percent={progress.percent}
        color={track.base}
        trackColor={track.tint}
        label={`${Math.round(progress.percent)}`}
        labelColor={track.text}
      />
      <div className="min-w-0 flex-1">
        <div className="truncate" style={{ fontSize: 13, fontWeight: 600 }}>
          {goal.title}
        </div>
        <div className="truncate" style={{ fontSize: 10, color: 'var(--muted)', marginTop: 2 }}>
          {valueLine}
        </div>
        <div className="flex flex-wrap items-center" style={{ gap: 5, marginTop: 7 }}>
          <TrackChip track={track} />
          <StatusChip variant={behind ? 'danger' : 'neutral'}>{statusLabel}</StatusChip>
        </div>
      </div>
    </Link>
  )
}
