/**
 * Seeded mock data. Everything is generated relative to *today's real date* so the app always
 * looks lived-in, and everything is deterministic — the PRNG is seeded per (task, date), so a
 * re-render never reshuffles history.
 *
 * PHASE 2: this whole module is replaced by IndexedDB hydration.
 */
import type { Entry, Goal, Measurement, Task } from '../types'
import { addDays, daysBetween, dowOf, fromISO, lastOccurrence, toISO, todayDate } from '../lib/date'
import { rngFor } from '../lib/prng'

const TODAY = todayDate()
export const TODAY_ISO = toISO(TODAY)

const at = (n: number) => toISO(addDays(TODAY, n))
const TODAY_DOW = TODAY.getDay()

const DAILY = [0, 1, 2, 3, 4, 5, 6]
/** Three non-consecutive days that always include today, so Today is never short a task. */
const THRICE_WEEKLY = [TODAY_DOW, (TODAY_DOW + 2) % 7, (TODAY_DOW + 4) % 7].sort((a, b) => a - b)

const BOOKS_END = lastOccurrence(6, 4) // 'Read 12 books' finished Jun 4
const RUN_END = lastOccurrence(3, 22) // 'Run a 10K' finished Mar 22

export const goals: Goal[] = [
  {
    id: 'g-weight',
    trackId: 'body',
    title: 'Lose 10 lbs',
    why: "Because I want to play football with Theo without stopping to catch my breath.",
    metricType: 'numeric',
    unit: 'lbs',
    startValue: 198,
    targetValue: 188,
    direction: 'down',
    windowDays: 30,
    windowStart: at(-11), // day 12 of 30
    status: 'active',
  },
  {
    id: 'g-meditate',
    trackId: 'mind',
    title: 'Meditate every morning',
    why: 'Ten minutes before the phone. That is the whole idea.',
    metricType: 'habit',
    unit: 'sessions',
    targetValue: 30,
    windowDays: 30,
    windowStart: at(-25), // day 26 of 30
    status: 'active',
  },
  {
    id: 'g-fund',
    trackId: 'wealth',
    title: 'Emergency fund',
    why: 'Three months of runway means I can walk away from a bad room.',
    metricType: 'numeric',
    unit: 'USD',
    startValue: 0,
    targetValue: 3000,
    direction: 'up',
    windowDays: 90,
    windowStart: at(-61), // day 62 of 90
    status: 'active',
  },
  {
    id: 'g-guitar',
    trackId: 'craft',
    title: 'Practice guitar 40 hours',
    why: 'I have owned it for six years and can play four chords.',
    metricType: 'duration',
    unit: 'hours',
    targetValue: 40,
    windowDays: 90,
    windowStart: at(-40),
    status: 'active',
  },
  {
    id: 'g-deepwork',
    trackId: 'mind',
    title: 'Finish Deep Work',
    metricType: 'checklist',
    windowDays: 30,
    windowStart: at(-17),
    status: 'active',
    checklistItems: [
      { id: 'c1', title: 'Part 1 — The Idea', doneAt: at(-14) },
      { id: 'c2', title: 'Rule 1 — Work Deeply', doneAt: at(-10) },
      { id: 'c3', title: 'Rule 2 — Embrace Boredom', doneAt: at(-4) },
      { id: 'c4', title: 'Rule 3 — Quit Social Media' },
      { id: 'c5', title: 'Rule 4 — Drain the Shallows' },
      { id: 'c6', title: 'Write up my own rules' },
    ],
  },
  {
    id: 'g-books',
    trackId: 'craft',
    title: 'Read 12 books',
    metricType: 'numeric',
    unit: 'books',
    startValue: 0,
    targetValue: 12,
    direction: 'up',
    windowDays: 180,
    windowStart: toISO(addDays(fromISO(BOOKS_END), -180)),
    status: 'finished',
    finishedOn: BOOKS_END,
  },
  {
    id: 'g-10k',
    trackId: 'body',
    title: 'Run a 10K',
    metricType: 'habit',
    unit: 'runs',
    targetValue: 40,
    windowDays: 90,
    windowStart: toISO(addDays(fromISO(RUN_END), -90)),
    status: 'finished',
    finishedOn: RUN_END,
  },
  {
    id: 'g-spanish',
    trackId: 'craft',
    title: 'Learn Spanish',
    why: 'Abandoned at day 61. Worth being honest about.',
    metricType: 'habit',
    unit: 'sessions',
    targetValue: 60,
    windowDays: 90,
    windowStart: at(-230),
    status: 'closed',
  },
]

export const tasks: Task[] = [
  // Today's six — 4 already complete, matching the 4/6 hero state.
  { id: 't-weigh', goalId: 'g-weight', title: 'Log weight', scheduleDays: DAILY, kind: 'log' },
  { id: 't-run', goalId: 'g-weight', title: 'Run 3 miles', scheduleDays: THRICE_WEEKLY, timeOfDay: '06:30', kind: 'tick' },
  { id: 't-meditate', goalId: 'g-meditate', title: 'Meditate 10 min', scheduleDays: DAILY, timeOfDay: '06:00', kind: 'tick' },
  { id: 't-move50', goalId: 'g-fund', title: 'Move $50', scheduleDays: DAILY, kind: 'tick' },
  { id: 't-guitar', goalId: 'g-guitar', title: 'Guitar 30 min', scheduleDays: DAILY, timeOfDay: '19:30', kind: 'tick' },
  { id: 't-read', goalId: 'g-deepwork', title: 'Read 20 pages', scheduleDays: DAILY, timeOfDay: '21:00', kind: 'tick' },
  // Historical tasks — they carry the year of entries behind the heatmap.
  { id: 't-books', goalId: 'g-books', title: 'Read 30 minutes', scheduleDays: DAILY, timeOfDay: '21:30', kind: 'tick' },
  { id: 't-training', goalId: 'g-10k', title: 'Training run', scheduleDays: [1, 3, 6], timeOfDay: '06:30', kind: 'tick' },
  { id: 't-spanish', goalId: 'g-spanish', title: 'Spanish 15 min', scheduleDays: DAILY, timeOfDay: '12:30', kind: 'tick' },
]

const TODAY_TASK_IDS = ['t-weigh', 't-run', 't-meditate', 't-move50', 't-guitar', 't-read']
const DONE_TODAY = ['t-meditate', 't-move50', 't-guitar', 't-read']

/** Per-track follow-through. Wealth is deliberately the weak one — that is the Stats argument. */
const TRACK_RATE: Record<string, number> = {
  body: 0.92,
  mind: 0.88,
  // Deliberately the weak track. With the 12-day perfect run on top this lands the fund near
  // $1,250 against a $2,067 pace, and Wealth near 40% on the Stats balance bars.
  wealth: 0.25,
  spirit: 0.7,
  craft: 0.84,
  bonds: 0.55,
}

/** The last 12 days are a clean run, so the streak reads 12 today and 13 once today is cleared. */
const PERFECT_RUN = 12
/** One bad week, ~5 months back. Perfect data hides design problems. */
const SLUMP_START = -152
const SLUMP_END = -145

const goalById = new Map(goals.map((g) => [g.id, g]))

function windowEnd(g: Goal): string {
  if (g.status === 'closed') {
    // Abandoned partway through — entries just stop.
    return toISO(addDays(fromISO(g.windowStart), 61))
  }
  if (g.finishedOn) return g.finishedOn
  return toISO(addDays(fromISO(g.windowStart), g.windowDays - 1))
}

const HISTORY_DAYS = 364

/** Every task scheduled on a given local date, given its goal's window. */
export function scheduledOn(dateISO: string): Task[] {
  return tasks.filter((t) => {
    const g = goalById.get(t.goalId)
    if (!g) return false
    if (dateISO < g.windowStart || dateISO > windowEnd(g)) return false
    return t.scheduleDays.includes(dowOf(dateISO))
  })
}

function wasCompleted(task: Task, dateISO: string, offset: number): boolean {
  if (offset === 0) return DONE_TODAY.includes(task.id)
  if (offset >= -PERFECT_RUN) return true
  if (offset >= SLUMP_START && offset <= SLUMP_END) return rngFor(task.id, dateISO)() < 0.2

  const g = goalById.get(task.goalId)!
  let p = TRACK_RATE[g.trackId] ?? 0.75
  const dow = dowOf(dateISO)
  if (dow === 0 || dow === 6) p *= 0.85
  // The closed goal decays before it is abandoned.
  if (g.status === 'closed') {
    const through = daysBetween(g.windowStart, dateISO) / 61
    p *= 1 - through * 0.7
  }
  return rngFor(task.id, dateISO)() < p
}

function buildEntries(): Entry[] {
  const out: Entry[] = []
  for (let offset = -HISTORY_DAYS; offset <= 0; offset++) {
    const dateISO = at(offset)
    for (const task of scheduledOn(dateISO)) {
      if (offset === 0 && !TODAY_TASK_IDS.includes(task.id)) continue
      if (!wasCompleted(task, dateISO, offset)) continue
      const entry: Entry = {
        id: `e-${task.id}-${dateISO}`,
        taskId: task.id,
        goalId: task.goalId,
        localDate: dateISO,
      }
      if (task.id === 't-guitar') entry.value = 0.5 // hours
      if (task.id === 't-move50') entry.value = 50
      out.push(entry)
    }
  }
  return out
}

export const entries: Entry[] = buildEntries()

/**
 * Weight: 198 → 194.8 over the 12 days so far, with noise. Real weight loss is not monotonic,
 * so some days go up — a chart that only ever falls looks fake and hides the pace line's job.
 */
function weightSeries(): Measurement[] {
  const g = goalById.get('g-weight')!
  const days = daysBetween(g.windowStart, TODAY_ISO)
  const start = 198
  const end = 194.8
  const out: Measurement[] = []
  for (let i = 0; i <= days; i++) {
    const dateISO = at(-days + i)
    const t = i / days
    const trend = start + (end - start) * t
    const noise = i === 0 || i === days ? 0 : (rngFor('weight', dateISO)() - 0.45) * 1.4
    const value = i === 0 ? start : i === days ? end : Math.round((trend + noise) * 10) / 10
    out.push({ id: `m-weight-${dateISO}`, goalId: 'g-weight', localDate: dateISO, value })
  }
  // Mid-series wobble is the point, but today should still be a step forward — otherwise the
  // day-cleared "moved today" summary reports a goal going backwards.
  const prev = out[days - 1]
  if (prev && prev.value <= end) prev.value = Math.round((end + 0.3) * 10) / 10
  return out
}

/** Emergency fund: the balance *is* the sum of the $50 days actually cleared. */
function fundSeries(): Measurement[] {
  const g = goalById.get('g-fund')!
  const days = daysBetween(g.windowStart, TODAY_ISO)
  const paid = new Set(entries.filter((e) => e.taskId === 't-move50').map((e) => e.localDate))
  const out: Measurement[] = []
  let total = 0
  for (let i = 0; i <= days; i++) {
    const dateISO = at(-days + i)
    if (paid.has(dateISO)) total += 50
    out.push({ id: `m-fund-${dateISO}`, goalId: 'g-fund', localDate: dateISO, value: total })
  }
  return out
}

/** Books, retroactively — 12 read across the finished window. */
function bookSeries(): Measurement[] {
  const g = goalById.get('g-books')!
  const out: Measurement[] = []
  for (let i = 1; i <= 12; i++) {
    const dateISO = toISO(addDays(fromISO(g.windowStart), Math.round((i / 12) * (g.windowDays - 1))))
    out.push({ id: `m-books-${i}`, goalId: 'g-books', localDate: dateISO, value: i })
  }
  return out
}

export const measurements: Measurement[] = [...weightSeries(), ...fundSeries(), ...bookSeries()]
