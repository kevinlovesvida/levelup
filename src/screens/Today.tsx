import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { HeroHeader } from '../components/HeroHeader'
import { NewGoalButton } from '../components/AppShell'
import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { SegmentedBar } from '../components/SegmentedBar'
import { TaskRow } from '../components/TaskRow'
import { NumberPadSheet } from '../components/NumberPadSheet'
import { DashedButton, SectionLabel, SectionTitle } from '../components/Primitives'
import { TrackDot } from '../components/Chips'
import { DevStateSheet, useLongPress } from '../dev/DevStates'
import { useData, useStore } from '../store/useStore'
import type { Data } from '../lib/derive'
import {
  clearedStreak,
  entryFor,
  goalOf,
  goalProgress,
  measurementsFor,
  tasksOn,
  trackOf,
} from '../lib/derive'
import { addISO, dayPart, formatLongDate, formatShort, fromISO } from '../lib/date'
import type { DayPart } from '../lib/date'
import type { Task } from '../types'

const TRACK_HINTS: Record<string, string> = {
  body: 'Weight, training, sleep',
  mind: 'Focus, reading, calm',
  wealth: 'Saving, earning, debt',
  spirit: 'Practice, stillness',
  craft: 'Skills, side projects',
  bonds: 'People you owe time',
}

const GROUPS: { id: DayPart; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
]

export default function Today() {
  const d = useData()
  const toggleTask = useStore((s) => s.toggleTask)
  const logValue = useStore((s) => s.logValue)
  const navigate = useNavigate()

  const [devOpen, setDevOpen] = useState(false)
  const [logTask, setLogTask] = useState<Task | null>(null)
  const longPress = useLongPress(() => setDevOpen(true))

  const due = useMemo(() => tasksOn(d, d.today), [d])
  const completed = due.filter((t) => entryFor(d, t.id, d.today))
  const remaining = due.length - completed.length
  const allClear = due.length > 0 && remaining === 0
  const streak = useMemo(() => clearedStreak(d, d.today), [d])

  const logGoal = logTask ? goalOf(d, logTask.goalId) : undefined
  const logTrack = trackOf(d, logGoal)
  const recent = useMemo(() => (logGoal ? recentValues(d, logGoal.id) : []), [d, logGoal])

  const hasGoals = d.goals.some((g) => g.status === 'active')

  // Nothing due, but they have goals running — a rest day, not an empty app.
  if (!due.length && hasGoals) {
    return (
      <>
        <HeroHeader variant="ember">
          <TodayTopRow d={d} streak={streak} inverted={false} longPress={longPress} />
          <div className="font-num font-bold" style={{ fontSize: 26, letterSpacing: '-0.03em', marginTop: 16 }}>
            Nothing due today
          </div>
          <p style={{ fontSize: 12, lineHeight: 1.5, marginTop: 6, color: 'rgba(255,255,255,0.86)' }}>
            None of your tasks are scheduled for today. Rest days count too.
          </p>
        </HeroHeader>
        <div style={{ padding: '14px 14px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <SectionTitle right={`${d.goals.filter((g) => g.status === 'active').length} running`}>
            Your goals
          </SectionTitle>
          {d.goals
            .filter((g) => g.status === 'active')
            .map((g) => {
              const track = trackOf(d, g)
              const p = goalProgress(d, g)
              return (
                <Link
                  key={g.id}
                  to={`/goals/${g.id}`}
                  className="flex items-center border bg-card"
                  style={{ borderRadius: 16, borderColor: 'var(--hairline)', padding: 12, gap: 10 }}
                >
                  <TrackDot color={track.base} size={7} />
                  <span className="min-w-0 flex-1 truncate" style={{ fontSize: 12.5, fontWeight: 500 }}>
                    {g.title}
                  </span>
                  <span className="font-num shrink-0 font-bold" style={{ fontSize: 12, color: track.text }}>
                    {Math.round(p.percent)}%
                  </span>
                </Link>
              )
            })}
        </div>
        <DevStateSheet open={devOpen} onClose={() => setDevOpen(false)} />
      </>
    )
  }

  // No goals at all. This is the shop window: someone has to understand the app from here.
  if (!due.length) {
    return (
      <>
        <HeroHeader variant="ember">
          <TodayTopRow d={d} streak={streak} inverted={false} longPress={longPress} />
          <h1
            className="font-num font-bold"
            style={{ fontSize: 25, lineHeight: 1.18, letterSpacing: '-0.03em', marginTop: 18 }}
          >
            One big thing.
            <br />
            Thirty small ones.
          </h1>
          <p style={{ fontSize: 12, lineHeight: 1.5, marginTop: 10, color: 'rgba(255,255,255,0.88)' }}>
            Set a goal with a deadline. Break it into daily work. Watch whether it is actually moving.
          </p>
        </HeroHeader>

        <div style={{ padding: '16px 14px 0', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <SectionTitle>Set your main goal</SectionTitle>
            <p style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4, lineHeight: 1.5 }}>
              The one thing you want to be different in 30 days. Pick where it fits and we will
              build it from there.
            </p>

            <div className="grid grid-cols-2" style={{ gap: 8, marginTop: 12 }}>
              {d.tracks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-label={`Start a ${t.name} goal`}
                  onClick={() => navigate('/goals/new', { state: { trackId: t.id } })}
                  className="flex items-center border bg-card text-left"
                  style={{ borderRadius: 16, borderColor: 'var(--hairline)', padding: '12px 13px', gap: 10 }}
                >
                  <span
                    className="grid shrink-0 place-items-center"
                    style={{ width: 30, height: 30, borderRadius: 10, background: t.tint, color: t.base }}
                  >
                    <Icon name={t.icon as IconName} size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate" style={{ fontSize: 12.5, fontWeight: 600 }}>
                      {t.name}
                    </span>
                    <span className="block truncate" style={{ fontSize: 10, color: 'var(--muted)', marginTop: 1 }}>
                      {TRACK_HINTS[t.id] ?? 'Your own thing'}
                    </span>
                  </span>
                </button>
              ))}
            </div>

            <div style={{ marginTop: 10 }}>
              <DashedButton onClick={() => navigate('/goals/new')}>
                <Icon name="plus" size={15} />
                Something else
              </DashedButton>
            </div>
          </div>
        </div>

        <DevStateSheet open={devOpen} onClose={() => setDevOpen(false)} />
      </>
    )
  }

  const grouped = GROUPS.map((g) => ({
    ...g,
    tasks: due.filter((t) => !entryFor(d, t.id, d.today) && dayPart(t.timeOfDay) === g.id).sort(byTime),
  })).filter((g) => g.tasks.length)

  const doneTasks = completed.slice().sort(byTime)

  return (
    <>
      <HeroHeader variant="ember">
        <TodayTopRow d={d} streak={streak} inverted={allClear} longPress={longPress} />

        {allClear ? (
          <div className="flex flex-col items-center text-center" style={{ marginTop: 16 }}>
            <span
              className="grid place-items-center"
              style={{ width: 52, height: 52, borderRadius: 18, background: 'rgba(255,255,255,0.22)' }}
            >
              <Icon name="check" size={28} strokeWidth={2.4} />
            </span>
            <div className="font-num font-bold" style={{ fontSize: 22, letterSpacing: '-0.03em', marginTop: 12 }}>
              Day cleared
            </div>
            <div className="font-num" style={{ fontSize: 12, fontWeight: 500, opacity: 0.85, marginTop: 3 }}>
              {due.length} of {due.length} · {streak} day streak
            </div>
          </div>
        ) : (
          <div className="font-num font-bold" style={{ fontSize: 44, letterSpacing: '-0.04em', marginTop: 12, lineHeight: 1.05 }}>
            {completed.length}
            <span style={{ fontSize: 18, fontWeight: 500, opacity: 0.75, marginLeft: 5 }}>/ {due.length}</span>
            <span className="font-sans" style={{ fontSize: 11, fontWeight: 400, marginLeft: 8, opacity: 0.85, letterSpacing: 'normal' }}>
              done
            </span>
          </div>
        )}

        <div style={{ marginTop: allClear ? 18 : 12 }}>
          <SegmentedBar total={due.length} completed={completed.length} />
        </div>
      </HeroHeader>

      <div style={{ padding: '14px 14px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {allClear ? (
          <MovedToday d={d} />
        ) : (
          <>
            <SectionTitle right={`${remaining} left`}>Today</SectionTitle>
            {grouped.map((g) => (
              <section key={g.id} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <SectionLabel>{g.label}</SectionLabel>
                {g.tasks.map((t) => (
                  <TodayRow key={t.id} d={d} task={t} onToggle={toggleTask} onLog={setLogTask} />
                ))}
              </section>
            ))}
          </>
        )}

        {doneTasks.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <SectionLabel>Done</SectionLabel>
            {doneTasks.map((t) => (
              <TodayRow key={t.id} d={d} task={t} onToggle={toggleTask} onLog={setLogTask} />
            ))}
          </section>
        )}

        {allClear && (
          <div
            className="text-center"
            style={{
              border: '1px dashed var(--hairline-strong)',
              borderRadius: 20,
              padding: '18px 16px',
              fontSize: 12,
              color: 'var(--muted)',
            }}
          >
            Nothing left today. Tomorrow starts at 5.
          </div>
        )}
      </div>

      {logTask && logGoal && (
        <NumberPadSheet
          open={!!logTask}
          onClose={() => setLogTask(null)}
          title={`Today's ${logTask.title.replace(/^Log\s+/i, '').toLowerCase()}`}
          goalName={logGoal.title}
          track={logTrack}
          unit={logGoal.unit}
          initialValue={entryFor(d, logTask.id, d.today)?.value}
          previousValue={recent[0]?.value}
          recentValues={recent}
          onSave={(v) => logValue(logTask.id, d.today, v)}
        />
      )}

      <DevStateSheet open={devOpen} onClose={() => setDevOpen(false)} />
    </>
  )
}

function byTime(a: Task, b: Task) {
  return (a.timeOfDay ?? '00:00').localeCompare(b.timeOfDay ?? '00:00')
}

function TodayRow({
  d,
  task,
  onToggle,
  onLog,
}: {
  d: Data
  task: Task
  onToggle: (id: string, date: string) => void
  onLog: (t: Task) => void
}) {
  const goal = goalOf(d, task.goalId)
  if (!goal) return null
  const entry = entryFor(d, task.id, d.today)
  return (
    <TaskRow
      task={task}
      goal={goal}
      track={trackOf(d, goal)}
      done={!!entry}
      value={entry?.value}
      onToggle={() => (task.kind === 'log' && !entry ? onLog(task) : onToggle(task.id, d.today))}
      onLog={() => onLog(task)}
    />
  )
}

function TodayTopRow({
  d,
  streak,
  inverted,
  longPress,
}: {
  d: Data
  streak: number
  inverted: boolean
  longPress: ReturnType<typeof useLongPress>
}) {
  return (
    <div className="flex items-center justify-between">
      <div style={{ fontSize: 12, fontWeight: 500, color: 'rgba(255,255,255,0.92)' }}>
        {formatLongDate(fromISO(d.today))}
      </div>
      <div className="flex items-center" style={{ gap: 7 }}>
        <NewGoalButton tone="overlay" />
        <button
          type="button"
          {...longPress}
          aria-label={`${streak} day streak. Long press for preview states.`}
          className="font-num flex items-center gap-1.5 font-bold"
          style={{
            background: inverted ? '#fff' : 'rgba(255,255,255,0.2)',
            color: inverted ? 'var(--ember-text)' : '#fff',
            borderRadius: 999,
            padding: '5px 11px',
            fontSize: 12,
            transition: 'all 200ms ease-out',
          }}
        >
          <Icon name="flame" size={13} strokeWidth={1.9} />
          {streak}
        </button>
      </div>
    </div>
  )
}

/** Every goal that moved today, with the percentage before and after. */
function MovedToday({ d }: { d: Data }) {
  const before: Data = { ...d, entries: d.entries.filter((e) => e.localDate !== d.today), measurements: d.measurements.filter((m) => m.localDate !== d.today) }
  const goalIds = [...new Set(tasksOn(d, d.today).map((t) => t.goalId))].filter((id) => {
    const goal = goalOf(d, id)
    // A goal whose percentage did not move today has not moved today.
    return goal ? Math.round(goalProgress(d, goal).percent) !== Math.round(goalProgress(before, goal).percent) : false
  })

  if (!goalIds.length) return null

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
      <SectionLabel>Moved today</SectionLabel>
      <div className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)' }}>
        {goalIds.map((id, i) => {
          const goal = goalOf(d, id)
          if (!goal) return null
          const track = trackOf(d, goal)
          const now = goalProgress(d, goal)
          const was = goalProgress(before, goal)
          return (
            <div
              key={id}
              className="flex items-center justify-between"
              style={{
                padding: '11px 13px',
                borderTop: i === 0 ? 'none' : '1px solid var(--hairline)',
                gap: 10,
              }}
            >
              <div className="flex min-w-0 items-center gap-2">
                <TrackDot color={track.base} />
                <span className="truncate" style={{ fontSize: 12, fontWeight: 500 }}>
                  {goal.title}
                </span>
              </div>
              <span className="font-num shrink-0 font-bold" style={{ fontSize: 12, color: track.text }}>
                {Math.round(was.percent)}% → {Math.round(now.percent)}%
              </span>
            </div>
          )
        })}
      </div>
    </section>
  )
}

/** The three most recent logged values plus yesterday — one tap covers the common case. */
function recentValues(d: Data, goalId: string) {
  const series = measurementsFor(d, goalId).filter((m) => m.localDate < d.today)
  const yesterday = series.find((m) => m.localDate === addISO(d.today, -1))
  const out: { label: string; value: number }[] = []
  if (yesterday) out.push({ label: 'Yesterday', value: yesterday.value })
  for (const m of series.slice().reverse()) {
    if (out.length >= 4) break
    if (yesterday && m.localDate === yesterday.localDate) continue
    if (out.some((o) => o.value === m.value)) continue
    out.push({ label: formatShort(m.localDate), value: m.value })
  }
  return out
}
