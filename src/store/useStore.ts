import { useMemo } from 'react'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { DevState, Entry, Expense, Goal, IncomeSource, Measurement, Payment, Quote, SyncState, Task, Track } from '../types'
import { DEFAULT_TRACKS } from '../lib/tracks'
import { entries as seedEntries, goals as seedGoals, measurements as seedMeasurements, tasks as seedTasks, TODAY_ISO } from '../mock/seed'
import { expenses as seedExpenses, income as seedIncome, payments as seedPayments } from '../mock/budget'
import quotesJson from '../mock/quotes.json'
import type { Data } from '../lib/derive'
import { tasksOn } from '../lib/derive'
import type { BudgetData } from '../lib/budget'
import type { Snapshot } from '../lib/remote'
import { dueDateOf } from '../lib/budget'

const quotes = quotesJson as Quote[]

export type Settings = {
  taskReminders: boolean
  streakWarning: boolean
  lastCall: boolean
  aiInsights: boolean
  weightUnit: string
  appearance: string
  quietHours: string
}

type State = {
  today: string
  tracks: typeof DEFAULT_TRACKS
  goals: Goal[]
  tasks: Task[]
  entries: Entry[]
  measurements: Measurement[]
  quotes: Quote[]
  income: IncomeSource[]
  expenses: Expense[]
  payments: Payment[]
  settings: Settings
  devState: DevState
  sync: SyncState
  pendingChanges: number
  onboarded: boolean
  signupDismissed: boolean
  /** Bumped by every mutation, so the sync engine knows there is something to push. */
  rev: number
  cloud: 'off' | 'syncing' | 'saved' | 'error'
  cloudError: string | null
  lastSyncedAt: string | null

  settleExpense: (expenseId: string, monthKey: string) => void
  logSpend: (expenseId: string, dateISO: string, amount: number) => void
  upsertExpense: (expense: Expense) => void
  removeExpense: (expenseId: string) => void
  upsertIncome: (source: IncomeSource) => void
  removeIncome: (incomeId: string) => void

  toggleTask: (taskId: string, dateISO: string) => void
  logValue: (taskId: string, dateISO: string, value: number) => void
  toggleChecklistItem: (goalId: string, itemId: string) => void
  addGoal: (goal: Goal, tasks: Task[]) => void
  setGoalStatus: (goalId: string, status: Goal['status']) => void
  deleteGoal: (goalId: string) => void
  updateGoal: (goalId: string, patch: Partial<Goal>) => void
  upsertTask: (task: Task) => void
  removeTask: (taskId: string) => void
  addChecklistItem: (goalId: string, title: string) => void
  removeChecklistItem: (goalId: string, itemId: string) => void
  upsertTrack: (track: Track) => void
  removeTrack: (trackId: string) => void
  resetApp: () => void
  extendGoal: (goalId: string, days: number) => void
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  setDevState: (s: DevState) => void
  setOnboarded: (v: boolean) => void
  dismissSignup: () => void
  hydrate: (snap: Snapshot) => void
  setCloud: (c: State['cloud'], error?: string | null) => void
}

/** PHASE 3: every mutation below also appends to a local outbox and is drained by a sync worker. */
function touchSync(set: (fn: (s: State) => Partial<State>) => void) {
  set((s) => ({ rev: s.rev + 1 }))
}

/**
 * PHASE 2 → 3: state now survives a refresh so someone can look around, build a goal and only
 * then be asked for an account. Once they sign up this local copy becomes the offline cache and
 * the outbox source; the server is the record.
 */
export const useStore = create<State>()(
  persist(
    (set, get) => ({
  today: TODAY_ISO,
  tracks: DEFAULT_TRACKS,
  // A real person starts with nothing. The seeded demo set now lives behind the dev-state
  // control (long-press the streak pill, or ?state=normal) so design review still works.
  goals: [],
  tasks: [],
  entries: [],
  measurements: [],
  quotes,
  income: [],
  expenses: [],
  payments: [],
  settings: {
    taskReminders: true,
    streakWarning: true,
    lastCall: false,
    aiInsights: true,
    weightUnit: 'lbs, USD',
    appearance: 'Light',
    quietHours: '11:00 pm — 6:00 am',
  },
  devState: 'normal',
  sync: 'synced',
  pendingChanges: 0,
  onboarded: false,
  signupDismissed: false,
  rev: 0,
  cloud: 'off',
  cloudError: null,
  lastSyncedAt: null,

  toggleTask: (taskId, dateISO) => {
    const s = get()
    const task = s.tasks.find((t) => t.id === taskId)
    if (!task) return
    const existing = s.entries.find((e) => e.taskId === taskId && e.localDate === dateISO)
    if (existing) {
      // PHASE 3: the real log is append-only; undo writes a compensating tombstone instead.
      set({ entries: s.entries.filter((e) => e !== existing) })
    } else {
      const entry: Entry = {
        id: `e-${taskId}-${dateISO}`,
        taskId,
        goalId: task.goalId,
        localDate: dateISO,
      }
      if (task.id === 't-guitar') entry.value = 0.5
      if (task.id === 't-move50') entry.value = 50
      set({ entries: [...s.entries, entry] })
      navigator.vibrate?.(10)
    }
    touchSync(set)
  },

  logValue: (taskId, dateISO, value) => {
    const s = get()
    const task = s.tasks.find((t) => t.id === taskId)
    if (!task) return
    const entries = s.entries.filter((e) => !(e.taskId === taskId && e.localDate === dateISO))
    entries.push({ id: `e-${taskId}-${dateISO}`, taskId, goalId: task.goalId, localDate: dateISO, value })
    const measurements = s.measurements.filter(
      (m) => !(m.goalId === task.goalId && m.localDate === dateISO),
    )
    measurements.push({ id: `m-${task.goalId}-${dateISO}`, goalId: task.goalId, localDate: dateISO, value })
    measurements.sort((a, b) => a.localDate.localeCompare(b.localDate))
    set({ entries, measurements })
    navigator.vibrate?.(10)
    touchSync(set)
  },

  toggleChecklistItem: (goalId, itemId) => {
    const s = get()
    set({
      goals: s.goals.map((g) =>
        g.id !== goalId
          ? g
          : {
              ...g,
              checklistItems: (g.checklistItems ?? []).map((i) =>
                i.id !== itemId ? i : { ...i, doneAt: i.doneAt ? undefined : s.today },
              ),
            },
      ),
    })
    touchSync(set)
  },

  addGoal: (goal, newTasks) => {
    set((s) => ({ goals: [goal, ...s.goals], tasks: [...s.tasks, ...newTasks] }))
    touchSync(set)
  },

  setGoalStatus: (goalId, status) => {
    set((s) => ({
      goals: s.goals.map((g) => (g.id === goalId ? { ...g, status, finishedOn: status === 'finished' ? s.today : g.finishedOn } : g)),
    }))
    touchSync(set)
  },

  /**
   * Hard delete — the goal, its tasks and its whole history.
   * PHASE 3: this writes a `deleted_at` tombstone instead, so the delete propagates to other
   * devices rather than being resurrected by a stale copy on the next sync.
   */
  deleteGoal: (goalId) => {
    set((s) => {
      const taskIds = new Set(s.tasks.filter((t) => t.goalId === goalId).map((t) => t.id))
      return {
        goals: s.goals.filter((g) => g.id !== goalId),
        tasks: s.tasks.filter((t) => t.goalId !== goalId),
        entries: s.entries.filter((e) => e.goalId !== goalId && !taskIds.has(e.taskId)),
        measurements: s.measurements.filter((m) => m.goalId !== goalId),
      }
    })
    touchSync(set)
  },

  updateGoal: (goalId, patch) => {
    set((s) => ({ goals: s.goals.map((g) => (g.id === goalId ? { ...g, ...patch } : g)) }))
    touchSync(set)
  },

  upsertTask: (task) => {
    set((s) => ({
      tasks: s.tasks.some((t) => t.id === task.id)
        ? s.tasks.map((t) => (t.id === task.id ? task : t))
        : [...s.tasks, task],
    }))
    touchSync(set)
  },

  removeTask: (taskId) => {
    set((s) => ({
      tasks: s.tasks.filter((t) => t.id !== taskId),
      entries: s.entries.filter((e) => e.taskId !== taskId),
    }))
    touchSync(set)
  },

  addChecklistItem: (goalId, title) => {
    set((s) => ({
      goals: s.goals.map((g) =>
        g.id === goalId
          ? { ...g, checklistItems: [...(g.checklistItems ?? []), { id: `ci-${Date.now()}`, title }] }
          : g,
      ),
    }))
    touchSync(set)
  },

  removeChecklistItem: (goalId, itemId) => {
    set((s) => ({
      goals: s.goals.map((g) =>
        g.id === goalId ? { ...g, checklistItems: (g.checklistItems ?? []).filter((i) => i.id !== itemId) } : g,
      ),
    }))
    touchSync(set)
  },

  upsertTrack: (track) => {
    set((s) => ({
      tracks: s.tracks.some((t) => t.id === track.id)
        ? s.tracks.map((t) => (t.id === track.id ? track : t))
        : [...s.tracks, track],
    }))
    touchSync(set)
  },

  /** Only safe for a track nothing points at — the caller checks. */
  removeTrack: (trackId) => {
    set((s) => ({ tracks: s.tracks.filter((t) => t.id !== trackId) }))
    touchSync(set)
  },

  /** Sign out leaves a clean app, not the demo set. The record lives in the account. */
  resetApp: () => {
    set({
      tracks: DEFAULT_TRACKS,
      goals: [],
      tasks: [],
      entries: [],
      measurements: [],
      income: [],
      expenses: [],
      payments: [],
      devState: 'normal',
      sync: 'synced',
      pendingChanges: 0,
      onboarded: false,
      signupDismissed: false,
      cloud: 'off',
      cloudError: null,
      lastSyncedAt: null,
    })
  },

  extendGoal: (goalId, days) => {
    set((s) => ({
      goals: s.goals.map((g) => (g.id === goalId ? { ...g, windowDays: g.windowDays + days, status: 'active' } : g)),
    }))
    touchSync(set)
  },

  settleExpense: (expenseId, monthKey) => {
    const s = get()
    const expense = s.expenses.find((e) => e.id === expenseId)
    if (!expense) return
    const existing = s.payments.filter(
      (p) => p.expenseId === expenseId && p.localDate.slice(0, 7) === monthKey,
    )
    if (existing.length) {
      // PHASE 3: the real log is append-only; unsettling writes a reversal, not a delete.
      set({ payments: s.payments.filter((p) => !existing.includes(p)) })
    } else {
      const due = dueDateOf(expense, monthKey)
      const localDate = monthKey === s.today.slice(0, 7) && due > s.today ? s.today : due
      set({
        payments: [
          ...s.payments,
          { id: `p-${expenseId}-${monthKey}`, expenseId, localDate, amount: expense.amount },
        ],
      })
      navigator.vibrate?.(10)
    }
    touchSync(set)
  },

  logSpend: (expenseId, dateISO, amount) => {
    set((s) => ({
      payments: [
        ...s.payments,
        { id: `p-${expenseId}-${dateISO}-${s.payments.length}`, expenseId, localDate: dateISO, amount },
      ],
    }))
    navigator.vibrate?.(10)
    touchSync(set)
  },

  upsertExpense: (expense) => {
    set((s) => {
      const exists = s.expenses.some((e) => e.id === expense.id)
      return {
        expenses: exists ? s.expenses.map((e) => (e.id === expense.id ? expense : e)) : [...s.expenses, expense],
      }
    })
    touchSync(set)
  },

  /** Removing a line takes its payment history with it. PHASE 3: tombstone instead. */
  removeExpense: (expenseId) => {
    set((s) => ({
      expenses: s.expenses.filter((e) => e.id !== expenseId),
      payments: s.payments.filter((p) => p.expenseId !== expenseId),
    }))
    touchSync(set)
  },

  upsertIncome: (source) => {
    set((s) => {
      const exists = s.income.some((i) => i.id === source.id)
      return {
        income: exists ? s.income.map((i) => (i.id === source.id ? source : i)) : [...s.income, source],
      }
    })
    touchSync(set)
  },

  removeIncome: (incomeId) => {
    set((s) => ({ income: s.income.filter((i) => i.id !== incomeId) }))
    touchSync(set)
  },

  setSetting: (key, value) => set((s) => ({ settings: { ...s.settings, [key]: value } })),

  setOnboarded: (v) => set({ onboarded: v }),

  dismissSignup: () => set({ signupDismissed: true }),

  /** Replace local state with what the server holds. Does not bump rev — this is not a change. */
  hydrate: (snap) =>
    set({
      tracks: snap.tracks.length ? snap.tracks : DEFAULT_TRACKS,
      goals: snap.goals,
      tasks: snap.tasks,
      entries: snap.entries,
      measurements: snap.measurements,
      income: snap.income,
      expenses: snap.expenses,
      payments: snap.payments,
    }),

  setCloud: (cloud, error = null) =>
    set({
      cloud,
      cloudError: error,
      lastSyncedAt: cloud === 'saved' ? new Date().toISOString() : undefined,
    } as Partial<State>),

  setDevState: (next) => {
    const s = get()
    const budgetSeed = { income: seedIncome, expenses: seedExpenses, payments: seedPayments }
    const base: Data = {
      goals: seedGoals,
      tasks: seedTasks,
      entries: seedEntries,
      measurements: seedMeasurements,
      tracks: s.tracks,
      today: s.today,
    }
    switch (next) {
      case 'empty':
        set({
          devState: next,
          goals: [], tasks: [], entries: [], measurements: [],
          income: [], expenses: [], payments: [],
          sync: 'synced', pendingChanges: 0,
        })
        return
      case 'cleared': {
        const due = tasksOn(base, s.today)
        const rest = seedEntries.filter((e) => e.localDate !== s.today)
        const loggedToday = (goalId: string) =>
          seedMeasurements.find((m) => m.goalId === goalId && m.localDate === s.today)?.value
        const todays: Entry[] = due.map((t) => ({
          id: `e-${t.id}-${s.today}`,
          taskId: t.id,
          goalId: t.goalId,
          localDate: s.today,
          value: t.id === 't-guitar' ? 0.5 : t.id === 't-move50' ? 50 : t.kind === 'log' ? loggedToday(t.goalId) : undefined,
        }))
        set({
          devState: next,
          goals: seedGoals,
          tasks: seedTasks,
          entries: [...rest, ...todays],
          measurements: seedMeasurements,
          ...budgetSeed,
          sync: 'synced',
          pendingChanges: 0,
        })
        return
      }
      case 'offline':
        set({
          devState: next,
          goals: seedGoals,
          tasks: seedTasks,
          entries: seedEntries,
          measurements: seedMeasurements,
          ...budgetSeed,
          sync: 'offline',
          pendingChanges: 3,
        })
        return
      default:
        set({
          devState: next,
          goals: seedGoals,
          tasks: seedTasks,
          entries: seedEntries,
          measurements: seedMeasurements,
          ...budgetSeed,
          sync: next === 'behind' ? 'pending' : 'synced',
          pendingChanges: next === 'behind' ? 3 : 0,
        })
    }
  },
    }),
    {
      name: 'levelup-cache-v2',
      storage: createJSONStorage(() => sessionStorage),
      // Only the record persists. Actions are recreated, and devState is a review tool that
      // should never be what someone comes back to.
      partialize: (s) => ({
        tracks: s.tracks,
        goals: s.goals,
        tasks: s.tasks,
        entries: s.entries,
        measurements: s.measurements,
        income: s.income,
        expenses: s.expenses,
        payments: s.payments,
        settings: s.settings,
        onboarded: s.onboarded,
        signupDismissed: s.signupDismissed,
      }),
    },
  ),
)

/** The derived-data bundle every selector in lib/derive takes. */
export function useData(): Data {
  const goals = useStore((s) => s.goals)
  const tasks = useStore((s) => s.tasks)
  const entries = useStore((s) => s.entries)
  const measurements = useStore((s) => s.measurements)
  const tracks = useStore((s) => s.tracks)
  const today = useStore((s) => s.today)
  return useMemo(
    () => ({ goals, tasks, entries, measurements, tracks, today }),
    [goals, tasks, entries, measurements, tracks, today],
  )
}

/** The budget bundle every selector in lib/budget takes. */
export function useBudgetData(): BudgetData {
  const income = useStore((s) => s.income)
  const expenses = useStore((s) => s.expenses)
  const payments = useStore((s) => s.payments)
  const today = useStore((s) => s.today)
  return useMemo(() => ({ income, expenses, payments, today }), [income, expenses, payments, today])
}
