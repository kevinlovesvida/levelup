export type MetricType = 'numeric' | 'habit' | 'checklist' | 'duration'
export type GoalStatus = 'active' | 'finished' | 'closed'
export type TaskKind = 'tick' | 'log'

export type Track = {
  id: string
  name: string
  base: string
  tint: string
  text: string
  icon: string
}

export type ChecklistItem = {
  id: string
  title: string
  doneAt?: string
}

export type Goal = {
  id: string
  trackId: string
  title: string
  why?: string
  metricType: MetricType
  unit?: string
  startValue?: number
  targetValue?: number
  direction?: 'down' | 'up'
  windowDays: number
  windowStart: string // ISO yyyy-mm-dd
  status: GoalStatus
  finishedOn?: string
  checklistItems?: ChecklistItem[]
}

export type Task = {
  id: string
  goalId: string
  title: string
  scheduleDays: number[] // 0=Sun .. 6=Sat
  timeOfDay?: string // 'HH:mm', 24h
  kind: TaskKind
}

// APPEND ONLY in the real app — mock mirrors that shape
export type Entry = {
  id: string
  taskId: string
  goalId: string
  localDate: string
  value?: number
}

export type Measurement = {
  id: string
  goalId: string
  localDate: string
  value: number
}

export type Quote = {
  id: string
  text: string
  author: string
  source: string
  tracks: string[]
}

export type SyncState = 'synced' | 'pending' | 'offline'
export type DevState = 'normal' | 'cleared' | 'empty' | 'offline' | 'behind'

// ---------------------------------------------------------------------------
// Budget
// ---------------------------------------------------------------------------

/** Categories carry the same colour contract as tracks, so they drop into the same components. */
export type BudgetCategory = Track

export type ExpenseKind = 'fixed' | 'variable' | 'saving'

export type IncomeSource = {
  id: string
  name: string
  amount: number
  dayOfMonth: number
  note?: string
}

export type Expense = {
  id: string
  name: string
  kind: ExpenseKind
  categoryId: string
  /** fixed and saving: the bill. variable: the monthly envelope. */
  amount: number
  dueDay?: number
  autopay?: boolean
  /** A saving line can feed one of your Wealth goals. */
  goalId?: string
}

// APPEND ONLY — same contract as entries and measurements
export type Payment = {
  id: string
  expenseId: string
  localDate: string
  amount: number
  note?: string
}
