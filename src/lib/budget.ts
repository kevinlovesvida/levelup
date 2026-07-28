/**
 * Budget categories and derivation.
 *
 * Same contract as lib/derive.ts: nothing here is stored. Every total, envelope balance and
 * due-day cluster is a function of (income + expenses + the append-only payment log).
 */
import type { BudgetCategory, Expense, IncomeSource, Payment } from '../types'
import { dayInMonth, daysInMonth, monthKeyOf, ordinal } from './date'

/**
 * Eight categories drawn from the track palette so the two systems read as one. Green is
 * reserved for saving — money you keep — which is why Utilities takes the teal instead.
 */
export const BUDGET_CATEGORIES: BudgetCategory[] = [
  { id: 'housing', name: 'Housing', base: '#7B5CFF', tint: '#EFEDFE', text: '#534AB7', icon: 'house' },
  { id: 'food', name: 'Food', base: '#F2A93B', tint: '#FCF0DA', text: '#854F0B', icon: 'cart' },
  { id: 'transport', name: 'Transport', base: '#3B8EF0', tint: '#E7F1FC', text: '#185FA5', icon: 'car' },
  { id: 'utilities', name: 'Utilities', base: '#4FA3A0', tint: '#E4F2F1', text: '#14615F', icon: 'bolt' },
  { id: 'health', name: 'Health', base: '#EE4C8B', tint: '#FCEAF1', text: '#993556', icon: 'heart' },
  { id: 'fun', name: 'Fun', base: '#FF9152', tint: '#FFF0EA', text: '#99451D', icon: 'ticket' },
  { id: 'saving', name: 'Saving', base: '#10B981', tint: '#E2F6EF', text: '#0F6E56', icon: 'piggy' },
  { id: 'debt', name: 'Debt', base: '#8B7AA8', tint: '#F0EDF5', text: '#574769', icon: 'credit-card' },
]

const FALLBACK: BudgetCategory = {
  id: 'other', name: 'Other', base: '#8C8079', tint: '#F3EFEC', text: '#5C534D', icon: 'wallet',
}

export function categoryOf(id: string): BudgetCategory {
  return BUDGET_CATEGORIES.find((c) => c.id === id) ?? FALLBACK
}

/** The header green. A gradient, so a root money screen never reads as a Wealth goal detail. */
export const MONEY_GRADIENT = 'linear-gradient(160deg, #34D399 0%, #10B981 55%, #047857 100%)'

export function formatMoney(n: number, opts: { cents?: boolean } = {}): string {
  const rounded = opts.cents ? n : Math.round(n)
  return `$${rounded.toLocaleString('en-US', {
    minimumFractionDigits: opts.cents ? 2 : 0,
    maximumFractionDigits: opts.cents ? 2 : 0,
  })}`
}

/** "$1.7k" for tight spots like calendar tooltips. */
export function formatMoneyShort(n: number): string {
  if (Math.abs(n) >= 1000) return `$${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return `$${Math.round(n)}`
}

// ---------------------------------------------------------------------------

export type BudgetData = {
  income: IncomeSource[]
  expenses: Expense[]
  payments: Payment[]
  today: string
}

export function paymentsIn(d: BudgetData, monthKey: string, expenseId?: string): Payment[] {
  return d.payments.filter(
    (p) => monthKeyOf(p.localDate) === monthKey && (!expenseId || p.expenseId === expenseId),
  )
}

export function spentOn(d: BudgetData, expenseId: string, monthKey: string): number {
  return paymentsIn(d, monthKey, expenseId).reduce((s, p) => s + p.amount, 0)
}

/** A fixed or saving line is settled once any payment lands for it that month. */
export function isSettled(d: BudgetData, expense: Expense, monthKey: string): boolean {
  return paymentsIn(d, monthKey, expense.id).length > 0
}

export function dueDateOf(expense: Expense, monthKey: string): string {
  return dayInMonth(monthKey, expense.dueDay ?? 1)
}

export type BudgetSummary = {
  income: number
  fixed: number
  variable: number
  saving: number
  /** Income not claimed by any line. Negative means the plan does not fit. */
  free: number
  variableSpent: number
  variableLeft: number
  fixedSettled: number
  fixedLeft: number
  daysLeft: number
  perDay: number
  /** 0..100 of the variable envelope consumed. */
  spentPct: number
  isCurrentMonth: boolean
  isPast: boolean
}

export function budgetSummary(d: BudgetData, monthKey: string): BudgetSummary {
  const income = d.income.reduce((s, i) => s + i.amount, 0)
  const byKind = (k: Expense['kind']) => d.expenses.filter((e) => e.kind === k)

  const fixed = byKind('fixed').reduce((s, e) => s + e.amount, 0)
  const saving = byKind('saving').reduce((s, e) => s + e.amount, 0)
  const variable = byKind('variable').reduce((s, e) => s + e.amount, 0)

  const variableSpent = byKind('variable').reduce((s, e) => s + spentOn(d, e.id, monthKey), 0)
  const committed = [...byKind('fixed'), ...byKind('saving')]
  const fixedSettled = committed
    .filter((e) => isSettled(d, e, monthKey))
    .reduce((s, e) => s + e.amount, 0)

  const currentMonth = monthKeyOf(d.today)
  const isCurrentMonth = monthKey === currentMonth
  const isPast = monthKey < currentMonth
  const dim = daysInMonth(monthKey)
  const daysLeft = isCurrentMonth ? dim - Number(d.today.slice(8)) : isPast ? 0 : dim

  const variableLeft = variable - variableSpent

  return {
    income,
    fixed,
    variable,
    saving,
    free: income - fixed - variable - saving,
    variableSpent,
    variableLeft,
    fixedSettled,
    fixedLeft: fixed + saving - fixedSettled,
    daysLeft,
    perDay: daysLeft > 0 ? Math.max(0, variableLeft) / daysLeft : 0,
    spentPct: variable > 0 ? Math.min(100, (variableSpent / variable) * 100) : 0,
    isCurrentMonth,
    isPast,
  }
}

// ---------------------------------------------------------------------------

export type DueDay = {
  day: number
  date: string
  total: number
  settled: number
  /** The biggest line that day — drives the dot colour. */
  lead?: Expense
  expenses: Expense[]
}

/** One entry per day of the month that money leaves. */
export function dueDays(d: BudgetData, monthKey: string): DueDay[] {
  const dim = daysInMonth(monthKey)
  const out: DueDay[] = []
  for (let day = 1; day <= dim; day++) {
    const date = dayInMonth(monthKey, day)
    const on = d.expenses.filter(
      (e) => e.kind !== 'variable' && dueDateOf(e, monthKey) === date,
    )
    if (!on.length) {
      out.push({ day, date, total: 0, settled: 0, expenses: [] })
      continue
    }
    const total = on.reduce((s, e) => s + e.amount, 0)
    const settled = on.filter((e) => isSettled(d, e, monthKey)).reduce((s, e) => s + e.amount, 0)
    const lead = on.slice().sort((a, b) => b.amount - a.amount)[0]
    out.push({ day, date, total, settled, lead, expenses: on })
  }
  return out
}

export type UpcomingBill = {
  expense: Expense
  date: string
  day: number
  settled: boolean
  daysAway: number
  label: string
}

/** Committed lines still to settle this month, soonest first. */
export function upcomingBills(d: BudgetData, monthKey: string): UpcomingBill[] {
  const todayDay = monthKeyOf(d.today) === monthKey ? Number(d.today.slice(8)) : 0
  return d.expenses
    .filter((e) => e.kind !== 'variable')
    .map((expense) => {
      const date = dueDateOf(expense, monthKey)
      const day = Number(date.slice(8))
      const daysAway = day - todayDay
      return {
        expense,
        date,
        day,
        settled: isSettled(d, expense, monthKey),
        daysAway,
        label:
          daysAway === 0 ? 'Today' : daysAway === 1 ? 'Tomorrow' : daysAway > 0 ? `in ${daysAway} days` : `${ordinal(day)}`,
      }
    })
    .filter((b) => !b.settled)
    .sort((a, b) => a.day - b.day)
}

export type Envelope = {
  expense: Expense
  category: BudgetCategory
  spent: number
  budget: number
  percent: number
  over: boolean
}

export function envelopes(d: BudgetData, monthKey: string): Envelope[] {
  return d.expenses
    .filter((e) => e.kind === 'variable')
    .map((expense) => {
      const spent = spentOn(d, expense.id, monthKey)
      return {
        expense,
        category: categoryOf(expense.categoryId),
        spent,
        budget: expense.amount,
        percent: expense.amount ? (spent / expense.amount) * 100 : 0,
        over: spent > expense.amount,
      }
    })
    .sort((a, b) => b.percent - a.percent)
}

/**
 * The read on the month, computed locally.
 * PHASE 5: the Edge Function returns a written version; this stays as the offline fallback.
 */
export function moneyRead(d: BudgetData, monthKey: string): string {
  const s = budgetSummary(d, monthKey)
  const env = envelopes(d, monthKey)
  const over = env.filter((e) => e.over)
  const heaviest = dueDays(d, monthKey).slice().sort((a, b) => b.total - a.total)[0]

  const shape =
    s.free < 0
      ? `The plan does not fit — you have committed ${formatMoney(-s.free)} more than you earn.`
      : `${formatMoney(s.free)} of your ${formatMoney(s.income)} is unassigned.`

  const envLine = over.length
    ? `${over.map((e) => e.expense.name).join(' and ')} ${over.length === 1 ? 'is' : 'are'} over — ${formatMoney(over.reduce((t, e) => t + (e.spent - e.budget), 0))} over the limit.`
    : s.isPast
      ? 'Every limit held.'
      : 'Every limit is still holding.'

  const clusterLine =
    heaviest && heaviest.total > s.income * 0.25
      ? ` ${formatMoney(heaviest.total)} leaves on the ${ordinal(heaviest.day)} alone, so the first week is the tight one.`
      : ''

  return `${shape} ${envLine}${clusterLine}`
}
