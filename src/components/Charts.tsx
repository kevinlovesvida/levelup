import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import type { Goal, Track } from '../types'
import { addISO, DAY_LETTERS, dowOf, formatShort } from '../lib/date'
import type { Data, HeatCell } from '../lib/derive'
import { entryFor, measurementsFor, windowEnd } from '../lib/derive'

const AXIS = { fontSize: 9, fill: 'var(--muted)', fontFamily: 'Space Grotesk' }

// ---------------------------------------------------------------------------
// numeric → line chart with a dashed target-pace line
// ---------------------------------------------------------------------------

export function NumericChart({
  goal,
  d,
  track,
  span,
}: {
  goal: Goal
  d: Data
  track: Track
  span: Span
}) {
  const series = measurementsFor(d, goal.id)
  const end = windowEnd(goal)
  const start = goal.startValue ?? 0
  const target = goal.targetValue ?? 0

  const rows: { date: string; label: string; actual?: number; pace: number }[] = []
  for (let cursor = goal.windowStart, i = 0; cursor <= end; cursor = addISO(cursor, 1), i++) {
    const m = series.find((s) => s.localDate === cursor)
    rows.push({
      date: cursor,
      label: formatShort(cursor),
      actual: m?.value,
      pace: start + ((target - start) * i) / Math.max(1, goal.windowDays - 1),
    })
  }

  // A line needs a fortnight minimum to read as a trend, so a one-week span widens.
  const seriesFrom = minISO(span.from, addISO(span.to, -13))
  const visible = rows.filter((r) => r.date >= seriesFrom && r.date <= span.to)
  const values = visible.flatMap((r) => [r.actual, r.pace].filter((v): v is number => v != null))
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const pad = (hi - lo) * 0.12 || 1
  const domain: [number, number] = [lo - pad, hi + pad]
  const ticks = [domain[0], (domain[0] + domain[1]) / 2, domain[1]]
  const lastActualIndex = visible.reduce((acc, r, i) => (r.actual != null ? i : acc), -1)

  return (
    <div
      style={{ height: 168, margin: '0 -6px' }}
      role="img"
      aria-label={`Line chart of ${goal.title}. Currently ${visible[lastActualIndex]?.actual ?? start} ${goal.unit ?? ''}, target ${target}, against a dashed target pace line.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={visible} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--hairline)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            interval={Math.max(0, Math.floor(visible.length / 4) - 1)}
            minTickGap={18}
          />
          <YAxis
            domain={domain}
            ticks={ticks}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            width={34}
            tickFormatter={(v: number) => `${Math.round(v)}`}
          />
          <Line
            type="linear"
            dataKey="pace"
            stroke="var(--hairline-strong)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="actual"
            stroke={track.base}
            strokeWidth={2}
            connectNulls={false}
            isAnimationActive={false}
            dot={(props: { cx?: number; cy?: number; index?: number }) =>
              props.index === lastActualIndex && props.cx != null && props.cy != null ? (
                <circle
                  key="end-dot"
                  cx={props.cx}
                  cy={props.cy}
                  r={4.5}
                  fill={track.base}
                  stroke="#fff"
                  strokeWidth={2}
                />
              ) : (
                <g key={`d-${props.index}`} />
              )
            }
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ChartLegend({ track }: { track: Track }) {
  return (
    <div className="flex items-center" style={{ gap: 14, marginTop: 10, fontSize: 10, color: 'var(--muted)' }}>
      <span className="flex items-center gap-1.5">
        <span style={{ width: 12, height: 2, borderRadius: 2, background: track.base }} />
        Actual
      </span>
      <span className="flex items-center gap-1.5">
        <span
          style={{ width: 12, height: 0, borderTop: '1.5px dashed var(--hairline-strong)' }}
        />
        Target pace
      </span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// habit → completion calendar
// ---------------------------------------------------------------------------

export type ChartRange = 'week' | 'month' | 'custom'

function maxISO(a: string, b: string) { return a > b ? a : b }
function minISO(a: string, b: string) { return a < b ? a : b }

export type Span = { from: string; to: string }

/**
 * The slice of dates a chart shows.
 *
 * Week and Month are anchored on today (clamped into the goal's window) and never reach further
 * back than the week the goal started, so a new goal does not render rows of empty weeks.
 */
export function chartSpan(
  goal: Goal,
  today: string,
  range: ChartRange,
  custom?: Span,
): Span {
  const wStart = goal.windowStart
  const wEnd = windowEnd(goal)

  if (range === 'custom') {
    return {
      from: custom?.from || wStart,
      to: custom?.to || wEnd,
    }
  }

  const anchor = minISO(maxISO(today, wStart), wEnd)
  const weekEnd = addISO(anchor, 6 - dowOf(anchor))
  const weeks = range === 'week' ? 1 : 4
  const rawFrom = addISO(weekEnd, -(weeks * 7 - 1))
  // Never start earlier than the week the goal itself began.
  const firstWeek = addISO(wStart, -dowOf(wStart))
  return { from: maxISO(rawFrom, firstWeek), to: minISO(weekEnd, addISO(wEnd, 6 - dowOf(wEnd))) }
}

type CellState = 'done' | 'missed' | 'rest' | 'future' | 'ahead' | 'outside'

export function ConsistencyCalendar({
  goal,
  d,
  track,
  span,
}: {
  goal: Goal
  d: Data
  track: Track
  span: Span
}) {
  const wStart = goal.windowStart
  const wEnd = windowEnd(goal)

  // Snap outward to whole Sunday-start weeks so every row is a real week.
  const from = addISO(span.from, -dowOf(span.from))
  const to = addISO(span.to, 6 - dowOf(span.to))

  const cells: { date: string; state: CellState; today: boolean }[] = []
  for (let cursor = from; cursor <= to; cursor = addISO(cursor, 1)) {
    if (cursor < wStart || cursor > wEnd) {
      cells.push({ date: cursor, state: 'outside', today: cursor === d.today })
      continue
    }
    const due = d.tasks.filter((t) => t.goalId === goal.id && t.scheduleDays.includes(dowOf(cursor)))
    const future = cursor > d.today
    let state: CellState
    if (!due.length) {
      // Nothing was scheduled. A rest day is not a miss.
      state = 'rest'
    } else if (due.every((t) => entryFor(d, t.id, cursor))) {
      state = future ? 'ahead' : 'done'
    } else {
      state = future ? 'future' : 'missed'
    }
    cells.push({ date: cursor, state, today: cursor === d.today })
  }

  // Drop whole weeks that fall entirely outside the goal — they are just empty rows.
  const rows: (typeof cells)[] = []
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7))
  const kept = rows.filter((r) => r.some((c) => c.state !== 'outside'))
  const flat = kept.flat()

  // Long spans drop the date numbers and shrink, so a 90-day window is still one tidy block.
  const compact = kept.length > 6

  const style = (state: CellState): React.CSSProperties => {
    switch (state) {
      case 'done':
        return { background: track.base, color: '#fff' }
      case 'ahead':
        return { background: track.tint, color: track.text, boxShadow: `inset 0 0 0 1.5px ${track.base}` }
      case 'missed':
        return { background: 'var(--hairline)', color: 'var(--muted)' }
      case 'rest':
        return { background: 'transparent', color: 'var(--muted-soft)', boxShadow: 'inset 0 0 0 1px var(--hairline)' }
      case 'future':
        return { background: 'var(--paper)', color: 'var(--muted-soft)' }
      default:
        // Outside the goal's window: shown, so the week reads as a whole week, but clearly inert.
        return { background: 'transparent', color: 'var(--hairline-strong)' }
    }
  }

  const done = flat.filter((c) => c.state === 'done').length
  const missed = flat.filter((c) => c.state === 'missed').length
  const grid: React.CSSProperties = { gridTemplateColumns: 'repeat(7, 1fr)', gap: compact ? 3 : 5 }

  return (
    <div>
      <div className="grid" style={{ ...grid, marginBottom: 5 }} aria-hidden>
        {DAY_LETTERS.map((l, i) => (
          <span key={i} className="text-center" style={{ fontSize: 9, color: 'var(--muted-soft)' }}>
            {l}
          </span>
        ))}
      </div>

      <div
        className="grid"
        style={grid}
        role="img"
        aria-label={`${done} days done, ${missed} missed, from ${formatShort(span.from)} to ${formatShort(span.to)}.`}
      >
        {flat.map((c) => (
          <span
            key={c.date}
            className="font-num grid place-items-center"
            style={{
              aspectRatio: '1',
              borderRadius: compact ? 5 : 10,
              fontSize: compact ? 0 : 11,
              fontWeight: c.state === 'done' ? 700 : 500,
              outline: c.today ? '2px solid var(--ink)' : 'none',
              outlineOffset: -1,
              transition: 'background 200ms ease-out',
              ...style(c.state),
            }}
          >
            {compact ? '' : Number(c.date.slice(8))}
          </span>
        ))}
      </div>

      <div className="flex flex-wrap items-center" style={{ gap: 12, marginTop: 12, fontSize: 10, color: 'var(--muted)' }}>
        <LegendSwatch color={track.base} label="Done" />
        <LegendSwatch color="var(--hairline)" label="Missed" />
        <LegendSwatch color="transparent" border="var(--hairline-strong)" label="Rest day" />
      </div>
    </div>
  )
}

function LegendSwatch({ color, label, border }: { color: string; label: string; border?: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        style={{
          width: 10,
          height: 10,
          borderRadius: 3,
          background: color,
          border: border ? `1px solid ${border}` : undefined,
        }}
      />
      {label}
    </span>
  )
}

// ---------------------------------------------------------------------------
// checklist → stepped bar of items completed over time
// ---------------------------------------------------------------------------

export function ChecklistChart({ goal, track, span }: { goal: Goal; track: Track; span: Span }) {
  const items = goal.checklistItems ?? []
  const end = windowEnd(goal)
  const rows: { date: string; label: string; done: number }[] = []
  let count = 0
  for (let cursor = goal.windowStart; cursor <= end; cursor = addISO(cursor, 1)) {
    count += items.filter((i) => i.doneAt === cursor).length
    rows.push({ date: cursor, label: formatShort(cursor), done: count })
  }
  const seriesFrom = minISO(span.from, addISO(span.to, -13))
  const visible = rows.filter((r) => r.date >= seriesFrom && r.date <= span.to)

  return (
    <div
      style={{ height: 168, margin: '0 -6px' }}
      role="img"
      aria-label={`Stepped chart: ${count} of ${items.length} steps completed.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={visible} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--hairline)" vertical={false} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} minTickGap={26} />
          <YAxis
            domain={[0, items.length]}
            ticks={[0, Math.round(items.length / 2), items.length]}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            width={26}
          />
          <Line
            type="stepAfter"
            dataKey="done"
            stroke={track.base}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

// ---------------------------------------------------------------------------
// duration → columns of hours per day
// ---------------------------------------------------------------------------

export function DurationChart({ goal, d, track, span }: { goal: Goal; d: Data; track: Track; span: Span }) {
  const end = windowEnd(goal)
  const rows: { date: string; label: string; hours: number }[] = []
  for (let cursor = goal.windowStart; cursor <= end && cursor <= d.today; cursor = addISO(cursor, 1)) {
    const hours = d.entries
      .filter((e) => e.goalId === goal.id && e.localDate === cursor)
      .reduce((s, e) => s + (e.value ?? 0), 0)
    rows.push({ date: cursor, label: formatShort(cursor), hours })
  }
  const visible = rows.filter((r) => r.date >= span.from && r.date <= span.to)
  const total = rows.reduce((s, r) => s + r.hours, 0)
  return (
    <div
      style={{ height: 168, margin: '0 -6px' }}
      role="img"
      aria-label={`Hours per day, ${Math.round(total * 10) / 10} hours logged so far.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={visible} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--hairline)" vertical={false} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} minTickGap={26} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} width={26} />
          <Bar dataKey="hours" fill={track.base} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Stats: year heatmap + track balance
// ---------------------------------------------------------------------------

const HEAT_LEVELS = ['#EFE7E1', '#FFD2C0', '#FF9152', '#FF5A2B']

export function YearHeatmap({ cells }: { cells: HeatCell[] }) {
  const totalDone = cells.reduce((s, c) => s + c.done, 0)
  return (
    <div>
      <div
        className="grid"
        style={{
          gridAutoFlow: 'column',
          gridTemplateRows: 'repeat(7, 1fr)',
          gridAutoColumns: '1fr',
          gap: 2,
        }}
        role="img"
        aria-label={`Heatmap of the last year: ${totalDone} tasks completed. Darker cells are busier days.`}
      >
        {cells.map((c) => (
          <span
            key={c.date}
            style={{
              aspectRatio: '1',
              borderRadius: 1,
              background: c.future ? HEAT_LEVELS[0] : HEAT_LEVELS[Math.min(3, c.done)],
            }}
          />
        ))}
      </div>
      <div className="flex items-center justify-end" style={{ gap: 4, marginTop: 10, fontSize: 10, color: 'var(--muted)' }}>
        <span>Less</span>
        {HEAT_LEVELS.map((c) => (
          <span key={c} style={{ width: 9, height: 9, borderRadius: 2, background: c }} />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}

export function TrackBalanceBars({
  rows,
}: {
  rows: { track: Track; percent: number; completed: number; scheduled: number }[]
}) {
  return (
    <div className="flex flex-col" style={{ gap: 9 }}>
      {rows.map((r) => (
        <div key={r.track.id} className="flex items-center" style={{ gap: 10 }}>
          <span style={{ width: 42, fontSize: 11, color: 'var(--ink)' }}>{r.track.name}</span>
          <span
            className="flex-1"
            style={{ height: 7, borderRadius: 4, background: 'var(--hairline)', overflow: 'hidden' }}
            role="img"
            aria-label={`${r.track.name}: ${r.percent} percent, ${r.completed} of ${r.scheduled} scheduled tasks`}
          >
            <span
              className="block h-full"
              style={{ width: `${r.percent}%`, background: r.track.base, borderRadius: 4 }}
            />
          </span>
          <span className="font-num font-bold" style={{ fontSize: 11, width: 30, textAlign: 'right' }}>
            {r.percent}%
          </span>
        </div>
      ))}
    </div>
  )
}
