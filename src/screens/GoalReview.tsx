import { useNavigate, useParams } from 'react-router-dom'
import { HeroHeader } from '../components/HeroHeader'
import { Icon } from '../components/Icon'
import { InsightCard } from '../components/InsightCard'
import { StatTile } from '../components/StatTile'
import { PrimaryButton, SecondaryButton } from '../components/Primitives'
import { ChartLegend, ChecklistChart, ConsistencyCalendar, DurationChart, NumericChart } from '../components/Charts'
import { useData, useStore } from '../store/useStore'
import {
  dayCleared,
  dayOfWindow,
  fmt,
  formatValue,
  goalBestStreak,
  goalOf,
  goalProgress,
  goalRate,
  trackOf,
} from '../lib/derive'
import { addISO } from '../lib/date'

export default function GoalReview() {
  const { id = '' } = useParams()
  const d = useData()
  const navigate = useNavigate()
  const extendGoal = useStore((s) => s.extendGoal)
  const setGoalStatus = useStore((s) => s.setGoalStatus)

  const goal = goalOf(d, id)
  if (!goal) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)', fontSize: 12 }}>
        That goal no longer exists.
      </div>
    )
  }

  const track = trackOf(d, goal)
  const progress = goalProgress(d, goal)
  const rate = goalRate(d, goal, d.today)
  const best = goalBestStreak(d, goal)
  const elapsed = dayOfWindow(goal, d.today)

  let cleared = 0
  for (let c = goal.windowStart; c <= d.today; c = addISO(c, 1)) if (dayCleared(d, c)) cleared++

  const start = goal.startValue ?? 0
  const target = goal.targetValue ?? 0
  const span = Math.abs(target - start)
  const moved = goal.metricType === 'numeric' ? Math.abs(progress.current - start) : progress.current
  const outOf = goal.metricType === 'numeric' ? span : target
  const achievedPct = outOf ? Math.min(100, (moved / outOf) * 100) : 0

  return (
    <>
      <HeroHeader variant="ember" style={{ padding: '14px 15px 24px' }}>
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Back" onClick={() => navigate(-1)}>
            <Icon name="arrow-left" size={20} />
          </button>
        </div>

        <div className="text-center" style={{ marginTop: 12 }}>
          <div className="font-num" style={{ fontSize: 11, fontWeight: 500, letterSpacing: '0.06em' }}>
            {goal.windowDays} DAYS DONE
          </div>
          <h1 className="font-num font-bold" style={{ fontSize: 19, letterSpacing: '-0.02em', marginTop: 7 }}>
            {goal.title}
          </h1>

          <div className="font-num font-bold" style={{ fontSize: 44, letterSpacing: '-0.04em', marginTop: 14, lineHeight: 1 }}>
            {goal.unit === 'USD' ? formatValue(moved, 'USD') : fmt(moved)}
          </div>
          <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>
            of {goal.unit === 'USD' ? formatValue(outOf, 'USD') : `${fmt(outOf)} ${goal.unit ?? ''}`.trim()}
          </div>

          <div
            className="flex"
            style={{ gap: 3, marginTop: 16 }}
            role="img"
            aria-label={`${Math.round(achievedPct)} percent of the target reached`}
          >
            <span style={{ flex: achievedPct || 0.001, height: 5, borderRadius: 3, background: '#fff' }} />
            <span
              style={{ flex: 100 - achievedPct || 0.001, height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.32)' }}
            />
          </div>

          {goal.metricType === 'numeric' && (
            <div className="font-num" style={{ fontSize: 11, fontWeight: 500, opacity: 0.85, marginTop: 9 }}>
              {formatValue(start, goal.unit)} → {formatValue(progress.current, goal.unit)}
            </div>
          )}
        </div>
      </HeroHeader>

      <div style={{ padding: '14px 14px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="flex" style={{ gap: 8 }}>
          <StatTile label="Days cleared" value={`${cleared}/${elapsed}`} />
          <StatTile label="Best streak" value={`${best}`} />
          <StatTile label="Tasks" value={`${rate.completed}/${rate.scheduled}`} />
        </div>

        <section className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)', padding: 14 }}>
          <h2 className="font-num font-bold" style={{ fontSize: 16, letterSpacing: '-0.02em' }}>
            The whole window
          </h2>
          <div style={{ marginTop: 12 }}>
            {goal.metricType === 'numeric' && <NumericChart goal={goal} d={d} track={track} span={{ from: goal.windowStart, to: addISO(goal.windowStart, goal.windowDays - 1) }} />}
            {goal.metricType === 'habit' && <ConsistencyCalendar goal={goal} d={d} track={track} span={{ from: goal.windowStart, to: addISO(goal.windowStart, goal.windowDays - 1) }} />}
            {goal.metricType === 'checklist' && <ChecklistChart goal={goal} track={track} span={{ from: goal.windowStart, to: addISO(goal.windowStart, goal.windowDays - 1) }} />}
            {goal.metricType === 'duration' && <DurationChart goal={goal} d={d} track={track} span={{ from: goal.windowStart, to: addISO(goal.windowStart, goal.windowDays - 1) }} />}
          </div>
          {goal.metricType === 'numeric' && <ChartLegend track={track} />}
        </section>

        {/* PHASE 5: this is where the goal_review AI summary lands. Local arithmetic until then. */}
        <InsightCard variant="dark" label="The read" body={reviewRead(goal.title, moved, outOf, goal.unit, cleared, elapsed, best, rate.percent)} />

        <div className="flex flex-col" style={{ gap: 8 }}>
          <PrimaryButton
            color="var(--ember)"
            onClick={() => {
              extendGoal(goal.id, 30)
              navigate(`/goals/${goal.id}`)
            }}
          >
            Extend 30 more days
          </PrimaryButton>
          <SecondaryButton
            onClick={() => {
              setGoalStatus(goal.id, 'finished')
              navigate('/goals')
            }}
          >
            Mark complete
          </SecondaryButton>
          <button
            type="button"
            onClick={() => {
              setGoalStatus(goal.id, 'closed')
              navigate('/goals')
            }}
            className="w-full"
            style={{ fontSize: 12, color: 'var(--muted)', padding: '8px 0' }}
          >
            Close it out
          </button>
        </div>
      </div>
    </>
  )
}

/** Report the result, do not scold. A shortfall is still a real outcome. */
function reviewRead(
  title: string,
  moved: number,
  outOf: number,
  unit: string | undefined,
  cleared: number,
  elapsed: number,
  best: number,
  ratePct: number,
): string {
  const unitLabel = unit === 'USD' ? '' : ` ${unit ?? ''}`
  const hit = moved >= outOf
  const opener = hit
    ? `You finished ${title.toLowerCase()} — ${fmt(moved)}${unitLabel} against a target of ${fmt(outOf)}${unitLabel}.`
    : `${fmt(moved)}${unitLabel} of ${fmt(outOf)}${unitLabel}. That is real movement, not a miss to explain away.`
  const middle = `You cleared ${cleared} of ${elapsed} days with a best run of ${best}, and hit ${ratePct}% of the tasks you scheduled for yourself.`
  const showedUp = elapsed > 0 && cleared / elapsed >= 0.8
  const close = hit
    ? 'The window worked. Set the next one before the habit cools.'
    : showedUp
      ? 'The follow-through was not the problem — the target was. Same daily work over a longer window gets you there.'
      : best >= 7
        ? `The long run of ${best} days shows the plan is sound; it was the restarts that cost you. Another 30 days at this rate closes the gap.`
        : 'The pattern is short bursts and long gaps. A smaller daily task you never skip will beat a bigger one you skip twice a week.'
  return `${opener} ${middle} ${close}`
}
