import { useMemo, useState } from 'react'
import { HeroHeader } from '../components/HeroHeader'
import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { InsightCard } from '../components/InsightCard'
import { NumberPadSheet } from '../components/NumberPadSheet'
import { ReportSheet } from '../components/ReportSheet'
import { ExpenseEditorSheet, IncomeEditorSheet } from '../components/BudgetEditors'
import { DashedButton, SectionLabel, SectionTitle, EmptyState, PrimaryButton } from '../components/Primitives'
import { AllocationBar, DueCalendar, EnvelopeBars } from '../components/BudgetCharts'
import { useBudgetData, useData, useStore } from '../store/useStore'
import {
  budgetSummary,
  categoryOf,
  dueDays,
  envelopes,
  formatMoney,
  isSettled,
  moneyRead,
  MONEY_GRADIENT,
} from '../lib/budget'
import type { Envelope } from '../lib/budget'
import type { Expense, ExpenseKind, IncomeSource } from '../types'
import { addMonths, monthKeyOf, monthName, monthTitle, ordinal } from '../lib/date'
import { BUDGET_MONTHS } from '../mock/budget'
import { goalOf } from '../lib/derive'

export default function Budget() {
  const b = useBudgetData()
  const d = useData()
  const settleExpense = useStore((s) => s.settleExpense)
  const logSpend = useStore((s) => s.logSpend)

  const [monthKey, setMonthKey] = useState(monthKeyOf(b.today))
  const [spendOn, setSpendOn] = useState<Envelope | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [editExpense, setEditExpense] = useState<{ editing: Expense | null; kind?: ExpenseKind } | null>(null)
  const [editIncome, setEditIncome] = useState<{ editing: IncomeSource | null } | null>(null)

  const summary = useMemo(() => budgetSummary(b, monthKey), [b, monthKey])
  const days = useMemo(() => dueDays(b, monthKey), [b, monthKey])
  const envs = useMemo(() => envelopes(b, monthKey), [b, monthKey])
  const read = useMemo(() => moneyRead(b, monthKey), [b, monthKey])

  const canGoBack = monthKey > BUDGET_MONTHS.earliest
  const canGoForward = monthKey < BUDGET_MONTHS.latest

  if (!b.expenses.length) {
    return (
      <>
        <HeroHeader variant="track" style={{ background: MONEY_GRADIENT }}>
          <h1 className="font-num font-bold" style={{ fontSize: 19, letterSpacing: '-0.02em' }}>
            Money
          </h1>
        </HeroHeader>
        <div style={{ padding: '14px 14px 0' }}>
          <EmptyState
            icon="wallet"
            title="No budget yet"
            body="Add what comes in and what goes out. The month shape, the due days and the spending limits build themselves from there."
            action={
              <PrimaryButton onClick={() => setEditIncome({ editing: null })}>Add what comes in</PrimaryButton>
            }
          />
        </div>
        <IncomeEditorSheet
          open={!!editIncome}
          onClose={() => setEditIncome(null)}
          editing={editIncome?.editing ?? null}
        />
        <ExpenseEditorSheet
          open={!!editExpense}
          onClose={() => setEditExpense(null)}
          editing={editExpense?.editing ?? null}
          defaultKind={editExpense?.kind}
        />
      </>
    )
  }

  const goalFor = (e: Expense) => (e.goalId ? goalOf(d, e.goalId) : undefined)

  // Unpaid first, then by due day — this replaces the separate "Coming up" list.
  const fixedLines = b.expenses
    .filter((e) => e.kind !== 'variable')
    .slice()
    .sort((x, y) => {
      const xs = isSettled(b, x, monthKey) ? 1 : 0
      const ys = isSettled(b, y, monthKey) ? 1 : 0
      return xs - ys || (x.dueDay ?? 1) - (y.dueDay ?? 1)
    })

  return (
    <>
      <HeroHeader variant="track" style={{ background: MONEY_GRADIENT }}>
        <div className="flex items-center justify-between">
          <h1 className="font-num font-bold" style={{ fontSize: 19, letterSpacing: '-0.02em' }}>
            Money
          </h1>
          <div className="flex items-center" style={{ gap: 7 }}>
            <button
              type="button"
              aria-label="Create a budget report"
              onClick={() => setReportOpen(true)}
              className="grid place-items-center"
              style={{ width: 30, height: 30, borderRadius: 11, background: 'rgba(255,255,255,0.2)' }}
            >
              <Icon name="report" size={16} />
            </button>
            <div
              className="flex items-center"
              style={{ background: 'rgba(255,255,255,0.2)', borderRadius: 999, padding: '2px 3px', gap: 2 }}
            >
            <button
              type="button"
              aria-label="Previous month"
              disabled={!canGoBack}
              onClick={() => setMonthKey(addMonths(monthKey, -1))}
              className="grid place-items-center"
              style={{ width: 22, height: 22, borderRadius: 999, opacity: canGoBack ? 1 : 0.35 }}
            >
              <Icon name="chevron-left" size={14} strokeWidth={2.2} />
            </button>
            <span className="font-num" style={{ fontSize: 11, fontWeight: 600, minWidth: 34, textAlign: 'center' }}>
              {monthName(monthKey)}
            </span>
            <button
              type="button"
              aria-label="Next month"
              disabled={!canGoForward}
              onClick={() => setMonthKey(addMonths(monthKey, 1))}
              className="grid place-items-center"
              style={{ width: 22, height: 22, borderRadius: 999, opacity: canGoForward ? 1 : 0.35 }}
            >
              <Icon name="chevron-right" size={14} strokeWidth={2.2} />
              </button>
            </div>
          </div>
        </div>

        <div
          className="font-num font-bold"
          style={{ fontSize: 42, letterSpacing: '-0.04em', marginTop: 16, lineHeight: 1 }}
        >
          {formatMoney(Math.abs(summary.variableLeft))}
          <span className="font-sans" style={{ fontSize: 11, fontWeight: 400, marginLeft: 9, opacity: 0.9, letterSpacing: 'normal' }}>
            {summary.variableLeft < 0 ? 'over your limits' : summary.isPast ? 'was left over' : 'left to spend'}
          </span>
        </div>

        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.82)', marginTop: 6 }}>
          {summary.isPast
            ? `${formatMoney(summary.variableSpent)} of ${formatMoney(summary.variable)} spent in ${monthTitle(monthKey)}`
            : `Variable budget · ${summary.daysLeft} days left · about ${formatMoney(summary.perDay)} a day`}
        </div>

        <div style={{ marginTop: 13 }}>
          <span
            className="flex w-full"
            style={{ height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.32)', overflow: 'hidden' }}
            role="img"
            aria-label={`${Math.round(summary.spentPct)} percent of the variable budget spent`}
          >
            <span
              className="block h-full"
              style={{
                width: `${summary.spentPct}%`,
                background: summary.variableLeft < 0 ? 'var(--danger)' : '#fff',
                borderRadius: 3,
                transition: 'width 300ms ease-out',
              }}
            />
          </span>
        </div>
      </HeroHeader>

      <div style={{ padding: '14px 14px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <section className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)', padding: 14 }}>
          <SectionTitle right={`${formatMoney(summary.income)} in`}>Where it goes</SectionTitle>
          <div style={{ marginTop: 13 }}>
            <AllocationBar summary={summary} />
          </div>
        </section>

        <section className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)', padding: 14 }}>
          <SectionTitle right={`${formatMoney(summary.fixedLeft)} still to go`}>When it hits</SectionTitle>
          <div style={{ marginTop: 13 }}>
            <DueCalendar days={days} monthKey={monthKey} today={b.today} />
          </div>
        </section>

        <section className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)', padding: 14 }}>
          <SectionTitle right="Tap to log">Spending limits</SectionTitle>
          <div style={{ marginTop: 8 }}>
            <EnvelopeBars rows={envs} onPick={setSpendOn} onEdit={(env) => setEditExpense({ editing: env.expense })} />
          </div>
          <div style={{ marginTop: 10 }}>
            <DashedButton onClick={() => setEditExpense({ editing: null, kind: 'variable' })}>
              <Icon name="plus" size={15} />
              Add a spending limit
            </DashedButton>
          </div>
        </section>

        {/* PHASE 5: server-side monthly read, cached by input hash. Local arithmetic until then. */}
        <InsightCard variant="dark" label={`${monthName(monthKey)} so far`} body={read} />

        <section style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <SectionLabel>Bills and saving</SectionLabel>
          <div className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)' }}>
            {fixedLines.map((e, i) => {
              const cat = categoryOf(e.categoryId)
              const settled = isSettled(b, e, monthKey)
              return (
                <div
                  key={e.id}
                  className="flex items-center"
                  style={{
                    gap: 10,
                    padding: '11px 13px',
                    borderTop: i === 0 ? 'none' : '1px solid var(--hairline)',
                    opacity: settled ? 0.62 : 1,
                  }}
                >
                  {/* The tile settles the bill; the row body opens the editor. */}
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={settled}
                    aria-label={`Mark ${e.name} ${settled ? 'unpaid' : 'paid'}`}
                    onClick={() => settleExpense(e.id, monthKey)}
                    className="grid shrink-0 place-items-center"
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 9,
                      background: settled ? cat.base : cat.tint,
                      color: settled ? '#fff' : cat.text,
                    }}
                  >
                    <Icon name={settled ? 'check' : (cat.icon as IconName)} size={13} strokeWidth={settled ? 2.6 : 1.8} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit ${e.name}, ${formatMoney(e.amount)}, due the ${ordinal(e.dueDay ?? 1)}`}
                    onClick={() => setEditExpense({ editing: e })}
                    className="flex min-w-0 flex-1 items-center text-left"
                    style={{ gap: 10 }}
                  >
                    <span className="min-w-0 flex-1">
                      <span
                        className="block truncate"
                        style={{ fontSize: 12, fontWeight: 500, textDecoration: settled ? 'line-through' : 'none' }}
                      >
                        {e.name}
                      </span>
                      <span
                        className="block truncate"
                        style={{
                          fontSize: 10,
                          marginTop: 1,
                          color: !settled && isDueSoon(e.dueDay ?? 1, b.today, monthKey) ? cat.text : 'var(--muted)',
                          fontWeight: !settled && isDueSoon(e.dueDay ?? 1, b.today, monthKey) ? 500 : 400,
                        }}
                      >
                        {settled ? 'Paid' : dueLabel(e.dueDay ?? 1, b.today, monthKey)}
                        {e.autopay ? ' · autopay' : ''}
                        {goalFor(e) ? ` · feeds ${goalFor(e)!.title}` : e.kind === 'saving' ? ' · saving' : ''}
                      </span>
                    </span>
                    <span className="font-num shrink-0 font-bold" style={{ fontSize: 12 }}>
                      {formatMoney(e.amount)}
                    </span>
                  </button>
                </div>
              )
            })}
          </div>
          <DashedButton onClick={() => setEditExpense({ editing: null, kind: 'fixed' })}>
            <Icon name="plus" size={15} />
            Add a bill or saving
          </DashedButton>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <SectionLabel>Coming in</SectionLabel>
          <div className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)' }}>
            {b.income.map((src, i) => (
              <button
                key={src.id}
                type="button"
                aria-label={`Edit ${src.name}, ${formatMoney(src.amount)} on the ${ordinal(src.dayOfMonth)}`}
                onClick={() => setEditIncome({ editing: src })}
                className="flex w-full items-center text-left"
                style={{ gap: 10, padding: '11px 13px', borderTop: i === 0 ? 'none' : '1px solid var(--hairline)' }}
              >
                <span
                  className="grid shrink-0 place-items-center"
                  style={{ width: 26, height: 26, borderRadius: 9, background: '#E2F6EF', color: '#0F6E56' }}
                >
                  <Icon name="coins" size={13} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate" style={{ fontSize: 12, fontWeight: 500 }}>
                    {src.name}
                  </span>
                  <span className="block" style={{ fontSize: 10, color: 'var(--muted)', marginTop: 1 }}>
                    {ordinal(src.dayOfMonth)}
                    {src.note ? ` · ${src.note}` : ''}
                  </span>
                </span>
                <span className="font-num shrink-0 font-bold" style={{ fontSize: 12, color: '#0F6E56' }}>
                  {formatMoney(src.amount)}
                </span>
              </button>
            ))}
          </div>
          <DashedButton onClick={() => setEditIncome({ editing: null })}>
            <Icon name="plus" size={15} />
            Add income
          </DashedButton>
        </section>
      </div>

      {spendOn && (
        <NumberPadSheet
          open={!!spendOn}
          onClose={() => setSpendOn(null)}
          title={`Add to ${spendOn.expense.name.toLowerCase()}`}
          goalName={`${formatMoney(spendOn.budget - spendOn.spent)} left of ${formatMoney(spendOn.budget)}`}
          track={spendOn.category}
          prefix="$"
          recentValues={recentSpends(b, spendOn)}
          onSave={(v) => logSpend(spendOn.expense.id, b.today, v)}
        />
      )}

      <ReportSheet open={reportOpen} onClose={() => setReportOpen(false)} />

      <ExpenseEditorSheet
        open={!!editExpense}
        onClose={() => setEditExpense(null)}
        editing={editExpense?.editing ?? null}
        defaultKind={editExpense?.kind}
      />
      <IncomeEditorSheet
        open={!!editIncome}
        onClose={() => setEditIncome(null)}
        editing={editIncome?.editing ?? null}
      />
    </>
  )
}

/** "Due today" beats "the 25th" when the 25th is today. */
function isDueSoon(dueDay: number, today: string, monthKey: string): boolean {
  if (monthKeyOf(today) !== monthKey) return false
  const away = dueDay - Number(today.slice(8))
  return away <= 2
}

function dueLabel(dueDay: number, today: string, monthKey: string): string {
  if (monthKeyOf(today) !== monthKey) return ordinal(dueDay)
  const todayDay = Number(today.slice(8))
  const away = dueDay - todayDay
  if (away === 0) return 'Due today'
  if (away === 1) return 'Due tomorrow'
  if (away > 1) return `Due in ${away} days`
  return `${ordinal(dueDay)} · late`
}

/** The last few amounts logged to this limit — most spends repeat. */
function recentSpends(b: ReturnType<typeof useBudgetData>, env: Envelope) {
  const seen = new Set<number>()
  const out: { label: string; value: number }[] = []
  for (const p of b.payments.filter((x) => x.expenseId === env.expense.id).slice().reverse()) {
    const rounded = Math.round(p.amount)
    if (rounded <= 0 || seen.has(rounded)) continue
    seen.add(rounded)
    out.push({ label: '', value: rounded })
    if (out.length >= 4) break
  }
  return out
}
