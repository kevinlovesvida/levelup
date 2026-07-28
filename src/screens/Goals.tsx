import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GoalCard } from '../components/GoalCard'
import { NewGoalButton } from '../components/AppShell'
import { Icon } from '../components/Icon'
import { SegmentedControl } from '../components/SegmentedControl'
import { DashedButton, EmptyState, PrimaryButton } from '../components/Primitives'
import { useData } from '../store/useStore'
import { daysLeft, formatValue, goalProgress, isBehindPace, trackOf } from '../lib/derive'
import { formatMedium } from '../lib/date'
import type { GoalStatus } from '../types'

export default function Goals() {
  const d = useData()
  const navigate = useNavigate()
  const [status, setStatus] = useState<GoalStatus>('active')
  const [trackFilter, setTrackFilter] = useState<string>('all')

  const counts = useMemo(
    () => ({
      active: d.goals.filter((g) => g.status === 'active').length,
      finished: d.goals.filter((g) => g.status === 'finished').length,
      closed: d.goals.filter((g) => g.status === 'closed').length,
    }),
    [d.goals],
  )

  const usedTracks = useMemo(
    () => d.tracks.filter((t) => d.goals.some((g) => g.trackId === t.id)),
    [d.tracks, d.goals],
  )

  const visible = d.goals.filter(
    (g) => g.status === status && (trackFilter === 'all' || g.trackId === trackFilter),
  )

  return (
    <div style={{ padding: 'max(16px, env(safe-area-inset-top)) 14px 0' }}>
      <div className="flex items-center justify-between">
        <h1 className="font-num font-bold" style={{ fontSize: 21, letterSpacing: '-0.02em' }}>
          Goals
        </h1>
        <NewGoalButton />
      </div>

      <div style={{ marginTop: 14 }}>
        <SegmentedControl
          value={status}
          onChange={(v) => setStatus(v as GoalStatus)}
          segments={[
            { id: 'active', label: 'Active', count: counts.active },
            { id: 'finished', label: 'Finished', count: counts.finished },
            { id: 'closed', label: 'Closed', count: counts.closed },
          ]}
        />
      </div>

      <div className="flex flex-wrap" style={{ gap: 6, marginTop: 12 }}>
        <FilterChip
          label="All"
          selected={trackFilter === 'all'}
          onClick={() => setTrackFilter('all')}
          bg="var(--ink)"
          fg="#fff"
        />
        {usedTracks.map((t) => (
          <FilterChip
            key={t.id}
            label={t.name}
            selected={trackFilter === t.id}
            onClick={() => setTrackFilter(t.id)}
            bg={t.base}
            fg="#fff"
            idleFg={t.text}
          />
        ))}
      </div>

      <div className="flex flex-col" style={{ gap: 9, marginTop: 14 }}>
        {visible.map((g) => {
          const track = trackOf(d, g)
          const progress = goalProgress(d, g)
          const behind = isBehindPace(d, g, d.today)
          const left = daysLeft(g, d.today)
          const statusLabel =
            g.status === 'finished'
              ? `Finished ${g.finishedOn ? formatMedium(g.finishedOn) : ''}`.trim()
              : g.status === 'closed'
                ? 'Closed'
                : behind
                  ? 'Behind pace'
                  : `${left} days left`
          const valueLine =
            g.metricType === 'numeric'
              ? `${formatValue(progress.current, g.unit)} of ${formatValue(g.targetValue ?? 0, g.unit)} ${g.unit === 'USD' ? '' : (g.unit ?? '')}`.trim()
              : progress.subline
          return (
            <GoalCard
              key={g.id}
              goal={g}
              track={track}
              progress={progress}
              valueLine={valueLine}
              statusLabel={statusLabel}
              behind={behind}
            />
          )
        })}

        {visible.length === 0 && (
          <EmptyState
            title={status === 'active' ? 'No active goals' : `Nothing ${status} yet`}
            body={
              status === 'active'
                ? 'One goal, one window, a couple of daily tasks. That is the whole method.'
                : 'Goals land here when a window closes out.'
            }
            action={status === 'active' ? <PrimaryButton onClick={() => navigate('/goals/new')}>New goal</PrimaryButton> : undefined}
          />
        )}

        {status === 'active' && visible.length > 0 && (
          <DashedButton onClick={() => navigate('/goals/new')}>
            <Icon name="plus" size={15} />
            New goal
          </DashedButton>
        )}
      </div>
    </div>
  )
}

function FilterChip({
  label,
  selected,
  onClick,
  bg,
  fg,
  idleFg,
}: {
  label: string
  selected: boolean
  onClick: () => void
  bg: string
  fg: string
  idleFg?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      style={{
        borderRadius: 999,
        padding: '6px 12px',
        fontSize: 11,
        fontWeight: selected ? 600 : 500,
        background: selected ? bg : 'var(--card)',
        color: selected ? fg : (idleFg ?? 'var(--muted)'),
        border: `1px solid ${selected ? bg : 'var(--hairline)'}`,
        transition: 'all 200ms ease-out',
      }}
    >
      {label}
    </button>
  )
}
