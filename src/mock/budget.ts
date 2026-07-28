/**
 * Seeded budget mock. Like the goal seed, everything is generated relative to today's real date
 * and keyed off a deterministic PRNG, so the numbers never reshuffle between renders.
 *
 * PHASE 2: replaced by IndexedDB hydration.
 */
import type { Expense, IncomeSource, Payment } from '../types'
import { addMonths, dayInMonth, daysInMonth, monthKeyOf, toISO, todayDate } from '../lib/date'
import { rngFor } from '../lib/prng'
import { dueDateOf } from '../lib/budget'

const TODAY = todayDate()
const TODAY_ISO = toISO(TODAY)
const THIS_MONTH = monthKeyOf(TODAY_ISO)
const TODAY_DAY = TODAY.getDate()

export const income: IncomeSource[] = [
  { id: 'i-salary', name: 'Salary', amount: 4050, dayOfMonth: 1, note: 'Direct deposit' },
  { id: 'i-freelance', name: 'Freelance', amount: 700, dayOfMonth: 20, note: 'Averaged' },
]

export const expenses: Expense[] = [
  // Fixed — the committed money, each with the day it actually leaves.
  { id: 'x-rent', name: 'Rent', kind: 'fixed', categoryId: 'housing', amount: 1650, dueDay: 1, autopay: true },
  { id: 'x-renters', name: 'Renters insurance', kind: 'fixed', categoryId: 'housing', amount: 18, dueDay: 6, autopay: true },
  { id: 'x-gym', name: 'Gym', kind: 'fixed', categoryId: 'health', amount: 42, dueDay: 3, autopay: true },
  { id: 'x-carpay', name: 'Car payment', kind: 'fixed', categoryId: 'transport', amount: 315, dueDay: 5, autopay: true },
  { id: 'x-carins', name: 'Car insurance', kind: 'fixed', categoryId: 'transport', amount: 128, dueDay: 8 },
  { id: 'x-phone', name: 'Phone', kind: 'fixed', categoryId: 'utilities', amount: 62, dueDay: 12, autopay: true },
  { id: 'x-internet', name: 'Internet', kind: 'fixed', categoryId: 'utilities', amount: 70, dueDay: 14, autopay: true },
  { id: 'x-electric', name: 'Electric', kind: 'fixed', categoryId: 'utilities', amount: 95, dueDay: 18 },
  { id: 'x-loan', name: 'Student loan', kind: 'fixed', categoryId: 'debt', amount: 240, dueDay: 25 },
  { id: 'x-streaming', name: 'Streaming', kind: 'fixed', categoryId: 'fun', amount: 34, dueDay: 26, autopay: true },
  { id: 'x-water', name: 'Water', kind: 'fixed', categoryId: 'utilities', amount: 46, dueDay: 28 },

  // Saving — feeds the Wealth goal you already have on the Goals tab.
  { id: 'x-efund', name: 'Emergency fund', kind: 'saving', categoryId: 'saving', amount: 500, dueDay: 2, goalId: 'g-fund' },

  // Variable — monthly envelopes rather than bills.
  { id: 'x-groceries', name: 'Groceries', kind: 'variable', categoryId: 'food', amount: 520 },
  { id: 'x-eatingout', name: 'Eating out', kind: 'variable', categoryId: 'food', amount: 260 },
  { id: 'x-gas', name: 'Gas', kind: 'variable', categoryId: 'transport', amount: 180 },
  { id: 'x-goingout', name: 'Going out', kind: 'variable', categoryId: 'fun', amount: 150 },
  { id: 'x-household', name: 'Household', kind: 'variable', categoryId: 'housing', amount: 90 },
]

/** How each envelope tends to run against its line. Eating out is the one that bites. */
const ENVELOPE_BIAS: Record<string, { factor: number; count: number }> = {
  'x-groceries': { factor: 0.85, count: 8 },
  'x-eatingout': { factor: 1.35, count: 11 },
  'x-gas': { factor: 0.95, count: 4 },
  'x-goingout': { factor: 1.1, count: 5 },
  'x-household': { factor: 0.6, count: 3 },
}

const MONTHS_OF_HISTORY = 3

/** Electric ran late in the month before last — one settled bill that missed its due day. */
const LATE_BILL = { expenseId: 'x-electric', monthKey: addMonths(THIS_MONTH, -2), day: 26 }

function committedPayments(monthKey: string): Payment[] {
  const out: Payment[] = []
  const isCurrent = monthKey === THIS_MONTH
  for (const e of expenses) {
    if (e.kind === 'variable') continue
    const due = dueDateOf(e, monthKey)
    const dueDay = Number(due.slice(8))
    // Autopay clears on the day. A manual bill takes a day or two to get around to, so anything
    // due in the last 48 hours is still sitting in Coming up.
    const clearsOn = e.autopay ? dueDay : dueDay + 2
    if (isCurrent && clearsOn > TODAY_DAY) continue
    const late = LATE_BILL.expenseId === e.id && LATE_BILL.monthKey === monthKey
    const paidOn = dayInMonth(monthKey, late ? LATE_BILL.day : clearsOn)
    out.push({ id: `p-${e.id}-${monthKey}`, expenseId: e.id, localDate: paidOn, amount: e.amount })
  }
  return out
}

function envelopePayments(monthKey: string): Payment[] {
  const out: Payment[] = []
  const dim = daysInMonth(monthKey)
  const isCurrent = monthKey === THIS_MONTH
  const lastDay = isCurrent ? TODAY_DAY : dim
  const elapsed = lastDay / dim

  for (const e of expenses) {
    if (e.kind !== 'variable') continue
    const bias = ENVELOPE_BIAS[e.id] ?? { factor: 1, count: 6 }
    const rng = rngFor('env', e.id, monthKey)
    // Months differ from each other, but a given month is always the same.
    const monthJitter = 0.85 + rng() * 0.3
    const target = e.amount * elapsed * bias.factor * monthJitter
    const count = Math.max(1, Math.round(bias.count * elapsed))

    const weights = Array.from({ length: count }, () => 0.5 + rng())
    const totalWeight = weights.reduce((s, w) => s + w, 0)

    for (let i = 0; i < count; i++) {
      const amount = Math.round(((weights[i] / totalWeight) * target) * 100) / 100
      if (amount <= 0) continue
      const day = Math.min(lastDay, Math.max(1, Math.ceil(((i + 0.5) / count) * lastDay + (rng() - 0.5) * 2)))
      out.push({
        id: `p-${e.id}-${monthKey}-${i}`,
        expenseId: e.id,
        localDate: dayInMonth(monthKey, day),
        amount,
      })
    }
  }
  return out
}

function buildPayments(): Payment[] {
  const out: Payment[] = []
  for (let back = MONTHS_OF_HISTORY; back >= 0; back--) {
    const monthKey = addMonths(THIS_MONTH, -back)
    out.push(...committedPayments(monthKey), ...envelopePayments(monthKey))
  }
  return out
}

export const payments: Payment[] = buildPayments()

export const BUDGET_MONTHS = {
  current: THIS_MONTH,
  earliest: addMonths(THIS_MONTH, -MONTHS_OF_HISTORY),
  latest: addMonths(THIS_MONTH, 1),
}
