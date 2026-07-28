/**
 * Range-based budget aggregation for reports.
 *
 * The month screens derive per calendar month. A report can span any window, so income and bills
 * are counted by *occurrence* (does this month's due date fall inside the range?) and envelopes
 * are prorated by the share of each month the range actually covers. That keeps a one-week report
 * honest instead of comparing seven days of spending against a whole month's budget.
 */
import type { BudgetCategory, Expense, IncomeSource } from '../types'
import type { BudgetData } from './budget'
import { categoryOf, dueDateOf } from './budget'
import { addISO, addMonths, dayInMonth, daysBetween, daysInMonth, fromISO, monthKeyOf, toISO } from './date'

export type RangePreset = 'week' | 'month' | 'quarter' | 'year' | 'custom'

export const RANGE_PRESETS: { id: RangePreset; label: string; hint: string }[] = [
  { id: 'week', label: 'Week', hint: 'Monday to today' },
  { id: 'month', label: 'Month', hint: 'The 1st to today' },
  { id: 'quarter', label: 'Quarter', hint: 'This quarter so far' },
  { id: 'year', label: 'Year', hint: 'January 1st to today' },
  { id: 'custom', label: 'Custom', hint: 'Pick any two dates' },
]

export function presetRange(preset: RangePreset, today: string): { from: string; to: string } {
  const d = fromISO(today)
  switch (preset) {
    case 'week': {
      // Monday-start week.
      const offset = (d.getDay() + 6) % 7
      return { from: addISO(today, -offset), to: today }
    }
    case 'month':
      return { from: `${monthKeyOf(today)}-01`, to: today }
    case 'quarter': {
      const firstMonth = Math.floor(d.getMonth() / 3) * 3
      return { from: toISO(new Date(d.getFullYear(), firstMonth, 1)), to: today }
    }
    case 'year':
      return { from: `${d.getFullYear()}-01-01`, to: today }
    default:
      return { from: addISO(today, -29), to: today }
  }
}

/** Every month key the range touches. */
function monthsIn(from: string, to: string): string[] {
  const out: string[] = []
  let key = monthKeyOf(from)
  const last = monthKeyOf(to)
  while (key <= last && out.length < 400) {
    out.push(key)
    key = addMonths(key, 1)
  }
  return out
}

/** How much of a given month the range covers, 0..1. */
function monthCoverage(monthKey: string, from: string, to: string): number {
  const dim = daysInMonth(monthKey)
  const start = `${monthKey}-01`
  const end = dayInMonth(monthKey, dim)
  const lo = from > start ? from : start
  const hi = to < end ? to : end
  if (hi < lo) return 0
  return (daysBetween(lo, hi) + 1) / dim
}

export type ReportIncomeRow = { source: IncomeSource; occurrences: number; total: number }

export type ReportBillRow = {
  expense: Expense
  category: BudgetCategory
  dueDates: string[]
  expected: number
  paid: number
  unpaid: number
}

export type ReportEnvelopeRow = {
  expense: Expense
  category: BudgetCategory
  budget: number
  spent: number
  delta: number
  over: boolean
  percent: number
}

export type ReportCategoryRow = { category: BudgetCategory; spent: number; percent: number }

export type BudgetReport = {
  from: string
  to: string
  days: number
  generatedAt: Date
  income: ReportIncomeRow[]
  incomeTotal: number
  bills: ReportBillRow[]
  savings: ReportBillRow[]
  billsExpected: number
  billsPaid: number
  savingExpected: number
  savingPaid: number
  envelopes: ReportEnvelopeRow[]
  envelopeBudget: number
  envelopeSpent: number
  byCategory: ReportCategoryRow[]
  totalOut: number
  net: number
  biggestDay?: { date: string; total: number }
}

export function buildReport(b: BudgetData, from: string, to: string): BudgetReport {
  const months = monthsIn(from, to)
  const inRange = (iso: string) => iso >= from && iso <= to

  // --- income, counted by pay date -----------------------------------------
  const income: ReportIncomeRow[] = b.income.map((source) => {
    const dates = months
      .map((m) => dayInMonth(m, source.dayOfMonth))
      .filter(inRange)
    return { source, occurrences: dates.length, total: dates.length * source.amount }
  })
  const incomeTotal = income.reduce((s, r) => s + r.total, 0)

  // --- committed lines, counted by due date --------------------------------
  const committed = b.expenses.filter((e) => e.kind !== 'variable')
  const billRows: ReportBillRow[] = committed.map((expense) => {
    const dueDates = months.map((m) => dueDateOf(expense, m)).filter(inRange)
    const expected = dueDates.length * expense.amount
    const paid = b.payments
      .filter((p) => p.expenseId === expense.id && inRange(p.localDate))
      .reduce((s, p) => s + p.amount, 0)
    return {
      expense,
      category: categoryOf(expense.categoryId),
      dueDates,
      expected,
      paid,
      unpaid: Math.max(0, expected - paid),
    }
  }).filter((r) => r.expected > 0 || r.paid > 0)

  const bills = billRows.filter((r) => r.expense.kind === 'fixed')
  const savings = billRows.filter((r) => r.expense.kind === 'saving')

  // --- envelopes, prorated by how much of each month the range covers -------
  const coverage = months.reduce((s, m) => s + monthCoverage(m, from, to), 0)
  const envelopes: ReportEnvelopeRow[] = b.expenses
    .filter((e) => e.kind === 'variable')
    .map((expense) => {
      const budget = Math.round(expense.amount * coverage * 100) / 100
      const spent = b.payments
        .filter((p) => p.expenseId === expense.id && inRange(p.localDate))
        .reduce((s, p) => s + p.amount, 0)
      return {
        expense,
        category: categoryOf(expense.categoryId),
        budget,
        spent,
        delta: budget - spent,
        over: spent > budget,
        percent: budget > 0 ? (spent / budget) * 100 : 0,
      }
    })
    .sort((a, b2) => b2.spent - a.spent)

  // --- everything that actually left, grouped by category ------------------
  const catTotals = new Map<string, number>()
  for (const p of b.payments) {
    if (!inRange(p.localDate)) continue
    const expense = b.expenses.find((e) => e.id === p.expenseId)
    if (!expense) continue
    catTotals.set(expense.categoryId, (catTotals.get(expense.categoryId) ?? 0) + p.amount)
  }
  const totalOut = [...catTotals.values()].reduce((s, v) => s + v, 0)
  const byCategory: ReportCategoryRow[] = [...catTotals.entries()]
    .map(([id, spent]) => ({
      category: categoryOf(id),
      spent,
      percent: totalOut > 0 ? (spent / totalOut) * 100 : 0,
    }))
    .sort((a, b2) => b2.spent - a.spent)

  // --- the single heaviest day ---------------------------------------------
  const dayTotals = new Map<string, number>()
  for (const p of b.payments) {
    if (!inRange(p.localDate)) continue
    dayTotals.set(p.localDate, (dayTotals.get(p.localDate) ?? 0) + p.amount)
  }
  const biggest = [...dayTotals.entries()].sort((a, b2) => b2[1] - a[1])[0]

  return {
    from,
    to,
    days: daysBetween(from, to) + 1,
    generatedAt: new Date(),
    income,
    incomeTotal,
    bills,
    savings,
    billsExpected: bills.reduce((s, r) => s + r.expected, 0),
    billsPaid: bills.reduce((s, r) => s + r.paid, 0),
    savingExpected: savings.reduce((s, r) => s + r.expected, 0),
    savingPaid: savings.reduce((s, r) => s + r.paid, 0),
    envelopes,
    envelopeBudget: envelopes.reduce((s, r) => s + r.budget, 0),
    envelopeSpent: envelopes.reduce((s, r) => s + r.spent, 0),
    byCategory,
    totalOut,
    net: incomeTotal - totalOut,
    biggestDay: biggest ? { date: biggest[0], total: biggest[1] } : undefined,
  }
}

/** "1 Jul – 31 Jul 2026" */
export function rangeLabel(from: string, to: string): string {
  const a = fromISO(from)
  const z = fromISO(to)
  const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const sameYear = a.getFullYear() === z.getFullYear()
  const left = `${a.getDate()} ${M[a.getMonth()]}${sameYear ? '' : ` ${a.getFullYear()}`}`
  const right = `${z.getDate()} ${M[z.getMonth()]} ${z.getFullYear()}`
  return `${left} – ${right}`
}

/** level-up-budget-2026-07-01-to-2026-07-25.pdf */
export function reportFilename(from: string, to: string): string {
  return `level-up-budget-${from}-to-${to}.pdf`
}
