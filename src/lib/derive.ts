/**
 * Everything on screen is derived from the append-only log. Nothing here mutates state, and no
 * progress number is ever stored — streaks, percentages, pace and consistency are all functions
 * of (entries + measurements + schedules).
 */
import type { Entry, Goal, Measurement, Quote, Task, Track } from '../types'
import { addISO, daysBetween, dowOf, formatShort } from './date'
import { FALLBACK_TRACK } from './tracks'
import { hashString, mulberry32 } from './prng'

export type Data = {
  goals: Goal[]
  tasks: Task[]
  entries: Entry[]
  measurements: Measurement[]
  tracks: Track[]
  today: string
}

export function trackOf(d: Data, goal?: Goal | null): Track {
  if (!goal) return FALLBACK_TRACK
  return d.tracks.find((t) => t.id === goal.trackId) ?? FALLBACK_TRACK
}

export function goalOf(d: Data, goalId: string): Goal | undefined {
  return d.goals.find((g) => g.id === goalId)
}

export function windowEnd(g: Goal): string {
  return addISO(g.windowStart, g.windowDays - 1)
}

export function dayOfWindow(g: Goal, today: string): number {
  return Math.min(g.windowDays, Math.max(1, daysBetween(g.windowStart, today) + 1))
}

export function daysLeft(g: Goal, today: string): number {
  return Math.max(0, daysBetween(today, windowEnd(g)))
}

/** Tasks scheduled on a date, for active goals whose window contains it. */
export function tasksOn(d: Data, dateISO: string): Task[] {
  return d.tasks.filter((t) => {
    const g = goalOf(d, t.goalId)
    if (!g || g.status !== 'active') return false
    if (dateISO < g.windowStart || dateISO > windowEnd(g)) return false
    return t.scheduleDays.includes(dowOf(dateISO))
  })
}

export function entryFor(d: Data, taskId: string, dateISO: string): Entry | undefined {
  return d.entries.find((e) => e.taskId === taskId && e.localDate === dateISO)
}

export function measurementsFor(d: Data, goalId: string): Measurement[] {
  return d.measurements
    .filter((m) => m.goalId === goalId)
    .sort((a, b) => a.localDate.localeCompare(b.localDate))
}

// ---------------------------------------------------------------------------
// Goal progress
// ---------------------------------------------------------------------------

export type GoalProgress = {
  current: number
  percent: number // 0..100, clamped
  unit: string
  /** e.g. "3.2 down · 6.8 to go" */
  subline: string
}

export function goalProgress(d: Data, g: Goal): GoalProgress {
  const unit = g.unit ?? ''
  switch (g.metricType) {
    case 'numeric': {
      const series = measurementsFor(d, g.id)
      const current = series.length ? series[series.length - 1].value : (g.startValue ?? 0)
      const start = g.startValue ?? 0
      const target = g.targetValue ?? 0
      const span = Math.abs(target - start)
      const moved = g.direction === 'down' ? start - current : current - start
      const percent = span === 0 ? 0 : clamp((moved / span) * 100)
      const remaining = Math.max(0, span - moved)
      const dir = g.direction === 'down' ? 'down' : 'saved'
      return {
        current,
        percent,
        unit,
        subline: `${fmt(moved)} ${dir} · ${fmt(remaining)} to go`,
      }
    }
    case 'habit': {
      const current = d.entries.filter(
        (e) => e.goalId === g.id && e.localDate >= g.windowStart && e.localDate <= windowEnd(g),
      ).length
      const target = g.targetValue ?? 1
      return {
        current,
        percent: clamp((current / target) * 100),
        unit,
        subline: `${current} of ${target} ${unit || 'days'}`,
      }
    }
    case 'checklist': {
      const items = g.checklistItems ?? []
      const current = items.filter((i) => i.doneAt).length
      return {
        current,
        percent: items.length ? clamp((current / items.length) * 100) : 0,
        unit: 'steps',
        subline: `${current} of ${items.length} steps done`,
      }
    }
    case 'duration': {
      const current = d.entries
        .filter((e) => e.goalId === g.id)
        .reduce((sum, e) => sum + (e.value ?? 0), 0)
      const target = g.targetValue ?? 1
      return {
        current: Math.round(current * 10) / 10,
        percent: clamp((current / target) * 100),
        unit,
        subline: `${fmt(current)} of ${target} ${unit}`,
      }
    }
  }
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, n))
}

export function fmt(n: number): string {
  if (Number.isInteger(n)) return `${n}`
  return `${Math.round(n * 10) / 10}`
}

export function formatValue(n: number, unit?: string): string {
  if (unit === 'USD') return `$${Math.round(n).toLocaleString('en-US')}`
  return fmt(n)
}

// ---------------------------------------------------------------------------
// Streaks, rates, pace
// ---------------------------------------------------------------------------

/** Consecutive scheduled days for this goal with an entry, walking back from today. */
export function goalStreak(d: Data, g: Goal, today: string): number {
  const taskIds = d.tasks.filter((t) => t.goalId === g.id).map((t) => t.id)
  if (!taskIds.length) return 0
  let streak = 0
  let cursor = today
  // Today not being done yet does not break the streak — the day is still open.
  let first = true
  while (cursor >= g.windowStart) {
    const due = d.tasks.filter((t) => taskIds.includes(t.id) && t.scheduleDays.includes(dowOf(cursor)))
    if (due.length) {
      const allDone = due.every((t) => entryFor(d, t.id, cursor))
      if (!allDone) {
        if (!first) break
      } else {
        streak++
      }
    }
    first = false
    cursor = addISO(cursor, -1)
  }
  return streak
}

export function goalBestStreak(d: Data, g: Goal): number {
  const taskIds = new Set(d.tasks.filter((t) => t.goalId === g.id).map((t) => t.id))
  let best = 0
  let run = 0
  const end = windowEnd(g)
  for (let cursor = g.windowStart; cursor <= end; cursor = addISO(cursor, 1)) {
    const due = d.tasks.filter((t) => taskIds.has(t.id) && t.scheduleDays.includes(dowOf(cursor)))
    if (!due.length) continue
    const allDone = due.every((t) => entryFor(d, t.id, cursor))
    run = allDone ? run + 1 : 0
    best = Math.max(best, run)
  }
  return best
}

export type Rate = { completed: number; scheduled: number; percent: number }

export function goalRate(d: Data, g: Goal, today: string): Rate {
  const taskIds = new Set(d.tasks.filter((t) => t.goalId === g.id).map((t) => t.id))
  const end = min(windowEnd(g), today)
  let completed = 0
  let scheduled = 0
  for (let cursor = g.windowStart; cursor <= end; cursor = addISO(cursor, 1)) {
    for (const t of d.tasks) {
      if (!taskIds.has(t.id)) continue
      if (!t.scheduleDays.includes(dowOf(cursor))) continue
      scheduled++
      if (entryFor(d, t.id, cursor)) completed++
    }
  }
  return { completed, scheduled, percent: scheduled ? Math.round((completed / scheduled) * 100) : 0 }
}

function min(a: string, b: string) {
  return a < b ? a : b
}

/** Every scheduled task on a date is done — and there was at least one. */
export function dayCleared(d: Data, dateISO: string): boolean {
  const due = tasksOn(d, dateISO)
  if (!due.length) return false
  return due.every((t) => entryFor(d, t.id, dateISO))
}

/** Consecutive cleared days ending today (or yesterday, while today is still open). */
export function clearedStreak(d: Data, today: string): number {
  let streak = 0
  let cursor = dayCleared(d, today) ? today : addISO(today, -1)
  for (let i = 0; i < 400; i++) {
    const due = tasksOn(d, cursor)
    if (due.length) {
      if (!due.every((t) => entryFor(d, t.id, cursor))) break
      streak++
    }
    cursor = addISO(cursor, -1)
  }
  return streak
}

/** Where a numeric goal *should* be today if it were exactly on pace. */
export function targetPaceValue(g: Goal, today: string): number {
  const start = g.startValue ?? 0
  const target = g.targetValue ?? 0
  const t = Math.min(1, Math.max(0, (daysBetween(g.windowStart, today) + 1) / g.windowDays))
  return start + (target - start) * t
}

/**
 * Behind pace means meaningfully off, not a rounding error — the band is a tenth of the goal's
 * whole span. This drives the only red chip in the app, so it has to be worth the alarm.
 */
export function isBehindPace(d: Data, g: Goal, today: string): boolean {
  if (g.status !== 'active') return false
  if (g.metricType === 'numeric') {
    const { current } = goalProgress(d, g)
    const expected = targetPaceValue(g, today)
    const band = Math.abs((g.targetValue ?? 0) - (g.startValue ?? 0)) * 0.1
    return g.direction === 'down' ? current > expected + band : current < expected - band
  }
  const { percent } = goalProgress(d, g)
  const elapsed = (dayOfWindow(g, today) / g.windowDays) * 100
  return percent < elapsed - 12
}

// ---------------------------------------------------------------------------
// Locally computed insight text
//
// PHASE 5: an Edge Function returns a written read instead. This arithmetic stays as the
// offline / insights-off fallback — the AI is an upgrade to this card, not a dependency of it.
// ---------------------------------------------------------------------------

export function goalInsight(d: Data, g: Goal, today: string): string {
  const prog = goalProgress(d, g)
  if (g.metricType === 'numeric') {
    const expected = targetPaceValue(g, today)
    const start = g.startValue ?? 0
    const target = g.targetValue ?? 0
    const moved = Math.abs(prog.current - start)
    const day = dayOfWindow(g, today)
    const perDay = moved / day
    if (perDay <= 0) {
      return `Nothing has moved yet. ${fmt(Math.abs(target - start))} ${g.unit} in ${daysLeft(g, today)} days needs about ${fmt(Math.abs(target - start) / Math.max(1, daysLeft(g, today)) * 7)} a week.`
    }
    const daysNeeded = Math.abs(target - prog.current) / perDay
    const finishISO = addISO(today, Math.ceil(daysNeeded))
    const ahead = g.direction === 'down' ? expected - prog.current : prog.current - expected
    const aheadDays = Math.abs(ahead) / perDay
    const lead =
      Math.abs(aheadDays) < 0.75
        ? 'Dead on pace.'
        : ahead > 0
          ? `${fmt(aheadDays)} days ahead of pace.`
          : `${fmt(aheadDays)} days behind pace.`
    return `${lead} At this rate you hit ${formatValue(target, g.unit)} on ${formatShort(finishISO)}.`
  }
  if (g.metricType === 'habit') {
    const rate = goalRate(d, g, today)
    const left = daysLeft(g, today)
    const remaining = Math.max(0, (g.targetValue ?? 0) - prog.current)
    if (remaining === 0) return `Target already met with ${left} days still on the clock.`
    return `${rate.percent}% of scheduled days cleared. ${remaining} to go with ${left} days left.`
  }
  if (g.metricType === 'duration') {
    const day = dayOfWindow(g, today)
    const perWeek = (prog.current / day) * 7
    const remaining = Math.max(0, (g.targetValue ?? 0) - prog.current)
    const weeks = perWeek > 0 ? remaining / perWeek : 0
    return `About ${fmt(perWeek)} ${g.unit} a week so far. ${fmt(remaining)} left is roughly ${Math.ceil(weeks)} more weeks.`
  }
  const items = g.checklistItems ?? []
  const done = items.filter((i) => i.doneAt).length
  return `${done} of ${items.length} steps done with ${daysLeft(g, today)} days left in the window.`
}

/** The Step-3 reality check. Null when the required rate is not aggressive. */
export function realityCheck(opts: {
  start?: number
  target?: number
  unit?: string
  windowDays: number
  direction?: 'down' | 'up'
}): string | null {
  const { start, target, unit, windowDays } = opts
  if (start == null || target == null || !windowDays) return null
  const span = Math.abs(target - start)
  if (!span) return null
  const perWeek = span / (windowDays / 7)
  // Rough "is this sane" thresholds by unit.
  const aggressive =
    unit === 'lbs' ? perWeek > 1.6 : unit === 'kg' ? perWeek > 0.7 : perWeek > span / 4
  if (!aggressive) return null
  const saferWindow = windowDays < 90 ? 90 : windowDays * 2
  const saferRate = span / (saferWindow / 7)
  return `Reaching ${formatValue(target, unit)} in ${windowDays} days means about ${fmt(perWeek)} ${unit ?? ''} a week. Over ${saferWindow} days it is ${fmt(saferRate)} — consider the longer window.`
}

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------

export function consistency(d: Data, today: string, days: number): Rate {
  let completed = 0
  let scheduled = 0
  for (let i = days - 1; i >= 0; i--) {
    const cursor = addISO(today, -i)
    for (const t of allTasksOn(d, cursor)) {
      scheduled++
      if (entryFor(d, t.id, cursor)) completed++
    }
  }
  return { completed, scheduled, percent: scheduled ? Math.round((completed / scheduled) * 100) : 0 }
}

/** Like tasksOn, but includes finished and closed goals — the historical record. */
export function allTasksOn(d: Data, dateISO: string): Task[] {
  return d.tasks.filter((t) => {
    const g = goalOf(d, t.goalId)
    if (!g) return false
    const end = g.status === 'closed' ? addISO(g.windowStart, 61) : (g.finishedOn ?? windowEnd(g))
    if (dateISO < g.windowStart || dateISO > end) return false
    return t.scheduleDays.includes(dowOf(dateISO))
  })
}

export type HeatCell = { date: string; done: number; scheduled: number; future: boolean }

export function heatmapCells(d: Data, today: string, days: number): HeatCell[] {
  const out: HeatCell[] = []
  const startOffset = -(days - 1)
  // Back up to the Sunday on or before the first day so columns are whole weeks.
  let cursor = addISO(today, startOffset)
  cursor = addISO(cursor, -dowOf(cursor))
  const lastCell = addISO(today, 6 - dowOf(today))
  while (cursor <= lastCell) {
    const scheduled = allTasksOn(d, cursor).length
    const done = allTasksOn(d, cursor).filter((t) => entryFor(d, t.id, cursor)).length
    out.push({ date: cursor, done, scheduled, future: cursor > today })
    cursor = addISO(cursor, 1)
  }
  return out
}

export type TrackBalance = { track: Track; percent: number; completed: number; scheduled: number }

export function trackBalance(d: Data, today: string, days: number): TrackBalance[] {
  const acc = new Map<string, { completed: number; scheduled: number }>()
  for (let i = days - 1; i >= 0; i--) {
    const cursor = addISO(today, -i)
    for (const t of allTasksOn(d, cursor)) {
      const g = goalOf(d, t.goalId)
      if (!g) continue
      const row = acc.get(g.trackId) ?? { completed: 0, scheduled: 0 }
      row.scheduled++
      if (entryFor(d, t.id, cursor)) row.completed++
      acc.set(g.trackId, row)
    }
  }
  return d.tracks
    .filter((t) => acc.has(t.id))
    .map((track) => {
      const row = acc.get(track.id)!
      return {
        track,
        completed: row.completed,
        scheduled: row.scheduled,
        percent: row.scheduled ? Math.round((row.completed / row.scheduled) * 100) : 0,
      }
    })
    .sort((a, b) => b.percent - a.percent)
}

/** A weekly read, computed locally. PHASE 5: replaced by the cached AI insight. */
export function weeklyRead(d: Data, today: string): string {
  const week = consistency(d, today, 7)
  const prior = consistency(d, addISO(today, -7), 7)
  const balance = trackBalance(d, today, 28)
  const best = balance[0]
  const worst = balance[balance.length - 1]
  const delta = week.percent - prior.percent
  const direction =
    Math.abs(delta) < 4 ? 'holding steady' : delta > 0 ? `up ${delta} points` : `down ${Math.abs(delta)} points`
  const behind = d.goals.filter((g) => g.status === 'active' && isBehindPace(d, g, today))
  const tail = behind.length
    ? ` ${behind[0].title} is the one slipping — it needs a run of days, not a big day.`
    : ' Nothing is behind pace right now.'
  if (!best || !worst) return `You cleared ${week.completed} of ${week.scheduled} tasks this week, ${direction} on last week.${tail}`
  return `You cleared ${week.completed} of ${week.scheduled} tasks this week, ${direction} on last week. Over the last four weeks ${best.track.name} has carried you at ${best.percent}% while ${worst.track.name} sat at ${worst.percent}%.${tail}`
}

// ---------------------------------------------------------------------------
// Quote of the day
// ---------------------------------------------------------------------------

export function quoteForDay(quotes: Quote[], dateISO: string, activeTrackIds: string[]): Quote {
  const pool = quotes.filter((q) => q.tracks.some((t) => activeTrackIds.includes(t)))
  const list = pool.length ? pool : quotes
  const rng = mulberry32(hashString(dateISO))
  return list[Math.floor(rng() * list.length)]
}
