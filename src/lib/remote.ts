/**
 * Cloud sync.
 *
 * The shape of it: the local store is a cache, Supabase is the record. On sign-in we pull
 * everything and replace local state. On every change we push the whole record back, debounced.
 *
 * Pushing whole tables rather than diffing individual mutations is a deliberate trade. A user's
 * entire dataset is a few hundred rows, so the bandwidth is irrelevant, and it means no mutation
 * path can ever be forgotten — a bug class that is very hard to notice, because the data just
 * quietly fails to arrive. What it costs is concurrent editing: two phones changing things at the
 * same moment resolve last-writer-wins across the whole set rather than merging.
 *
 * PHASE 3 proper: the outbox and per-row merge from the architecture doc replace this, and the
 * append-only log makes concurrent edits conflict-free.
 */
import type { Entry, Expense, Goal, IncomeSource, Measurement, Payment, Task, Track } from '../types'
import { supabase } from './supabase'

export type Snapshot = {
  tracks: Track[]
  goals: Goal[]
  tasks: Task[]
  entries: Entry[]
  measurements: Measurement[]
  income: IncomeSource[]
  expenses: Expense[]
  payments: Payment[]
}

const nullIfEmpty = (v: string | undefined) => (v && v.length ? v : null)

// --- local shape → database row ---------------------------------------------

const toRows = (uid: string, s: Snapshot) => ({
  tracks: s.tracks.map((t, i) => ({
    id: t.id, user_id: uid, name: t.name, base: t.base, tint: t.tint,
    text_color: t.text, icon: t.icon, sort_order: i,
  })),
  goals: s.goals.map((g) => ({
    id: g.id, user_id: uid, track_id: g.trackId, title: g.title, why: nullIfEmpty(g.why),
    metric_type: g.metricType, unit: nullIfEmpty(g.unit),
    start_value: g.startValue ?? null, target_value: g.targetValue ?? null,
    direction: g.direction ?? null, window_start: g.windowStart, window_days: g.windowDays,
    status: g.status, finished_on: g.finishedOn ?? null,
  })),
  tasks: s.tasks.map((t, i) => ({
    id: t.id, user_id: uid, goal_id: t.goalId, title: t.title,
    schedule_days: t.scheduleDays, time_of_day: nullIfEmpty(t.timeOfDay),
    kind: t.kind, sort_order: i,
  })),
  checklist_items: s.goals.flatMap((g) =>
    (g.checklistItems ?? []).map((c, i) => ({
      id: `${g.id}::${c.id}`, user_id: uid, goal_id: g.id, title: c.title,
      sort_order: i, done_at: c.doneAt ?? null,
    })),
  ),
  entries: s.entries.map((e) => ({
    id: e.id, user_id: uid, task_id: e.taskId, goal_id: e.goalId,
    local_date: e.localDate, value: e.value ?? null,
  })),
  measurements: s.measurements.map((m) => ({
    id: m.id, user_id: uid, goal_id: m.goalId, local_date: m.localDate, value: m.value,
  })),
  income_sources: s.income.map((i) => ({
    id: i.id, user_id: uid, name: i.name, amount: i.amount,
    day_of_month: i.dayOfMonth, note: nullIfEmpty(i.note),
  })),
  expenses: s.expenses.map((e) => ({
    id: e.id, user_id: uid, name: e.name, kind: e.kind, category_id: e.categoryId,
    amount: e.amount, due_day: e.dueDay ?? null, autopay: Boolean(e.autopay),
    goal_id: e.goalId ?? null,
  })),
  payments: s.payments.map((p) => ({
    id: p.id, user_id: uid, expense_id: p.expenseId, local_date: p.localDate,
    amount: p.amount, note: nullIfEmpty(p.note),
  })),
})

/** Parents before children, so a foreign key never points at a row that is not there yet. */
const WRITE_ORDER = [
  'tracks', 'goals', 'tasks', 'checklist_items',
  'entries', 'measurements', 'income_sources', 'expenses', 'payments',
] as const

// --- push --------------------------------------------------------------------

export async function pushSnapshot(uid: string, snap: Snapshot): Promise<void> {
  if (!supabase) return
  const rows = toRows(uid, snap)

  // Children first, so deleting a parent never trips a foreign key.
  for (const table of [...WRITE_ORDER].reverse()) {
    const keep = rows[table].map((r) => r.id)
    let q = supabase.from(table).delete().eq('user_id', uid)
    if (keep.length) q = q.not('id', 'in', `(${keep.map((k) => `"${k}"`).join(',')})`)
    const { error } = await q
    if (error) throw error
  }

  for (const table of WRITE_ORDER) {
    const payload = rows[table] as unknown as Record<string, unknown>[]
    if (!payload.length) continue
    // The row shape differs per table, so the generated union cannot narrow here.
    const client = supabase.from(table) as unknown as {
      upsert: (v: Record<string, unknown>[], o: { onConflict: string }) => Promise<{ error: unknown }>
    }
    const { error } = await client.upsert(payload, { onConflict: 'id' })
    if (error) throw error
  }
}

// --- pull --------------------------------------------------------------------

type Row = Record<string, unknown>

export async function pullSnapshot(uid: string): Promise<Snapshot | null> {
  if (!supabase) return null

  const grab = async (table: string) => {
    const { data, error } = await supabase!.from(table).select('*').eq('user_id', uid)
    if (error) throw error
    return (data ?? []) as Row[]
  }

  const [tracks, goals, tasks, checklist, entries, measurements, income, expenses, payments] =
    await Promise.all(WRITE_ORDER.map(grab))

  const stepsByGoal = new Map<string, { id: string; title: string; doneAt?: string }[]>()
  for (const c of checklist.sort((a, b) => Number(a.sort_order) - Number(b.sort_order))) {
    const goalId = String(c.goal_id)
    const list = stepsByGoal.get(goalId) ?? []
    list.push({
      id: String(c.id).split('::')[1] ?? String(c.id),
      title: String(c.title),
      doneAt: (c.done_at as string) ?? undefined,
    })
    stepsByGoal.set(goalId, list)
  }

  const bySort = (a: Row, b: Row) => Number(a.sort_order) - Number(b.sort_order)

  return {
    tracks: tracks.sort(bySort).map((t) => ({
      id: String(t.id), name: String(t.name), base: String(t.base), tint: String(t.tint),
      text: String(t.text_color), icon: String(t.icon),
    })),
    goals: goals.map((g) => ({
      id: String(g.id), trackId: String(g.track_id ?? ''), title: String(g.title),
      why: (g.why as string) ?? undefined,
      metricType: g.metric_type as Goal['metricType'],
      unit: (g.unit as string) ?? undefined,
      startValue: g.start_value == null ? undefined : Number(g.start_value),
      targetValue: g.target_value == null ? undefined : Number(g.target_value),
      direction: (g.direction as Goal['direction']) ?? undefined,
      windowStart: String(g.window_start), windowDays: Number(g.window_days),
      status: g.status as Goal['status'],
      finishedOn: (g.finished_on as string) ?? undefined,
      checklistItems: stepsByGoal.get(String(g.id)),
    })),
    tasks: tasks.sort(bySort).map((t) => ({
      id: String(t.id), goalId: String(t.goal_id), title: String(t.title),
      scheduleDays: (t.schedule_days as number[]) ?? [0, 1, 2, 3, 4, 5, 6],
      // Postgres hands back "06:30:00"; the app wants "06:30".
      timeOfDay: t.time_of_day ? String(t.time_of_day).slice(0, 5) : undefined,
      kind: t.kind as Task['kind'],
    })),
    entries: entries.map((e) => ({
      id: String(e.id), taskId: String(e.task_id), goalId: String(e.goal_id),
      localDate: String(e.local_date),
      value: e.value == null ? undefined : Number(e.value),
    })),
    measurements: measurements.map((m) => ({
      id: String(m.id), goalId: String(m.goal_id), localDate: String(m.local_date),
      value: Number(m.value),
    })),
    income: income.map((i) => ({
      id: String(i.id), name: String(i.name), amount: Number(i.amount),
      dayOfMonth: Number(i.day_of_month), note: (i.note as string) ?? undefined,
    })),
    expenses: expenses.map((e) => ({
      id: String(e.id), name: String(e.name), kind: e.kind as Expense['kind'],
      categoryId: String(e.category_id), amount: Number(e.amount),
      dueDay: e.due_day == null ? undefined : Number(e.due_day),
      autopay: Boolean(e.autopay), goalId: (e.goal_id as string) ?? undefined,
    })),
    payments: payments.map((p) => ({
      id: String(p.id), expenseId: String(p.expense_id), localDate: String(p.local_date),
      amount: Number(p.amount), note: (p.note as string) ?? undefined,
    })),
  }
}

export function isEmptySnapshot(s: Snapshot): boolean {
  return (
    s.goals.length === 0 &&
    s.entries.length === 0 &&
    s.expenses.length === 0 &&
    s.income.length === 0
  )
}
