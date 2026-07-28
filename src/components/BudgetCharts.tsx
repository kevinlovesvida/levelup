import { Icon } from './Icon'
import { DAY_LETTERS, dowOf, ordinal } from '../lib/date'
import { formatMoney, formatMoneyShort } from '../lib/budget'
import type { BudgetSummary, DueDay, Envelope } from '../lib/budget'
import { categoryOf } from '../lib/budget'

// ---------------------------------------------------------------------------
// Where the month goes — one stacked bar against income
// ---------------------------------------------------------------------------

type Slice = { id: string; label: string; amount: number; color: string; muted?: boolean }

export function AllocationBar({ summary }: { summary: BudgetSummary }) {
  const slices: Slice[] = [
    { id: 'fixed', label: 'Fixed', amount: summary.fixed, color: 'var(--ink)' },
    { id: 'variable', label: 'Variable', amount: summary.variable, color: 'var(--ember)' },
    { id: 'saving', label: 'Saving', amount: summary.saving, color: '#10B981' },
    { id: 'free', label: 'Unassigned', amount: Math.max(0, summary.free), color: 'var(--hairline-strong)', muted: true },
  ].filter((s) => s.amount > 0)

  const total = slices.reduce((s, x) => s + x.amount, 0) || 1
  const pct = (n: number) => (n / total) * 100

  return (
    <div>
      <div
        className="flex w-full"
        style={{ gap: 2 }}
        role="img"
        aria-label={slices.map((s) => `${s.label} ${formatMoney(s.amount)}, ${Math.round(pct(s.amount))} percent`).join('. ')}
      >
        {slices.map((s) => (
          <span
            key={s.id}
            style={{
              width: `${pct(s.amount)}%`,
              height: 10,
              borderRadius: 999,
              background: s.color,
              transition: 'width 300ms ease-out',
            }}
          />
        ))}
      </div>

      <div className="grid grid-cols-2" style={{ gap: '9px 12px', marginTop: 13 }}>
        {slices.map((s) => (
          <div key={s.id} className="flex items-center" style={{ gap: 7 }}>
            <span className="shrink-0 rounded-full" style={{ width: 7, height: 7, background: s.color }} />
            <span className="min-w-0 flex-1">
              <span className="block truncate" style={{ fontSize: 11, color: 'var(--muted)' }}>
                {s.label}
              </span>
              <span
                className="font-num block font-bold"
                style={{ fontSize: 13, letterSpacing: '-0.02em', color: s.muted ? 'var(--muted)' : 'var(--ink)' }}
              >
                {formatMoney(s.amount)}
              </span>
            </span>
            <span className="font-num shrink-0" style={{ fontSize: 10, color: 'var(--muted-soft)' }}>
              {Math.round(pct(s.amount))}%
            </span>
          </div>
        ))}
      </div>

      {summary.free < 0 && (
        <p style={{ fontSize: 11, lineHeight: 1.45, color: 'var(--danger-text)', marginTop: 12 }}>
          Committed {formatMoney(-summary.free)} more than you earn. Something has to give.
        </p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// When it hits — a month calendar with dots scaled by the amount leaving that day
// ---------------------------------------------------------------------------

export function DueCalendar({
  days,
  monthKey,
  today,
}: {
  days: DueDay[]
  monthKey: string
  today: string
}) {
  const max = Math.max(1, ...days.map((d) => d.total))
  const lead = dowOf(`${monthKey}-01`)

  // Perceptual scaling: area, not diameter, tracks the amount.
  const dotSize = (amount: number) => (amount <= 0 ? 0 : 7 + 13 * Math.sqrt(amount / max))

  const grid: React.CSSProperties = {
    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
    gap: 3,
  }

  const total = days.reduce((s, d) => s + d.total, 0)

  return (
    <div>
      <div className="grid" style={{ ...grid, marginBottom: 4 }} aria-hidden>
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
        aria-label={`${formatMoney(total)} of bills across the month. ${days
          .filter((d) => d.total > 0)
          .map((d) => `${ordinal(d.day)}: ${formatMoney(d.total)}`)
          .join(', ')}`}
      >
        {Array.from({ length: lead }, (_, i) => (
          <span key={`pad-${i}`} />
        ))}
        {days.map((d) => {
          const size = dotSize(d.total)
          const cat = d.lead ? categoryOf(d.lead.categoryId) : null
          const isToday = d.date === today
          const fullySettled = d.total > 0 && d.settled >= d.total
          return (
            <span
              key={d.day}
              className="relative grid place-items-center"
              style={{
                aspectRatio: '1',
                borderRadius: 8,
                background: isToday ? 'var(--paper)' : 'transparent',
                boxShadow: isToday ? '0 0 0 1.5px var(--ink)' : undefined,
              }}
            >
              <span
                className="font-num absolute"
                style={{
                  top: 2,
                  left: 4,
                  fontSize: 8,
                  color: isToday ? 'var(--ink)' : 'var(--muted-soft)',
                  fontWeight: isToday ? 700 : 400,
                }}
              >
                {d.day}
              </span>
              {size > 0 && cat && (
                <span
                  title={`${ordinal(d.day)} — ${formatMoney(d.total)}`}
                  style={{
                    width: size,
                    height: size,
                    borderRadius: 999,
                    marginTop: 4,
                    background: fullySettled ? cat.base : cat.tint,
                    border: fullySettled ? 'none' : `1.5px solid ${cat.base}`,
                  }}
                />
              )}
            </span>
          )
        })}
      </div>

      <div
        className="flex flex-wrap items-center"
        style={{ gap: 12, marginTop: 12, fontSize: 10, color: 'var(--muted)' }}
      >
        <span className="flex items-center gap-1.5">
          <span style={{ width: 9, height: 9, borderRadius: 999, background: 'var(--muted-soft)' }} />
          Paid
        </span>
        <span className="flex items-center gap-1.5">
          <span
            style={{ width: 9, height: 9, borderRadius: 999, border: '1.5px solid var(--muted-soft)' }}
          />
          Still to come
        </span>
        <span style={{ color: 'var(--muted-soft)' }}>Bigger dot, bigger bill</span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Envelopes — variable spend against its line
// ---------------------------------------------------------------------------

export function EnvelopeBars({
  rows,
  onPick,
  onEdit,
}: {
  rows: Envelope[]
  /** Tapping the row logs a spend — the frequent action. */
  onPick: (env: Envelope) => void
  /** The pencil edits the envelope itself. */
  onEdit: (env: Envelope) => void
}) {
  return (
    <div className="flex flex-col" style={{ gap: 4 }}>
      {rows.map((r) => {
        const filled = Math.min(100, r.percent)
        const overflow = r.over ? Math.min(100, r.percent - 100) : 0
        return (
          <div key={r.expense.id} className="flex items-center" style={{ gap: 8, padding: '7px 0' }}>
            <button
              type="button"
              onClick={() => onPick(r)}
              className="min-w-0 flex-1 text-left"
              aria-label={`${r.expense.name}: ${formatMoney(r.spent)} of ${formatMoney(r.budget)} spent${r.over ? ', over budget' : ''}. Log a spend.`}
            >
              <div className="flex items-baseline justify-between" style={{ gap: 8, marginBottom: 6 }}>
                <span className="truncate" style={{ fontSize: 12, fontWeight: 500 }}>
                  {r.expense.name}
                </span>
                <span className="font-num shrink-0" style={{ fontSize: 11 }}>
                  <span style={{ fontWeight: 700, color: r.over ? 'var(--danger-text)' : 'var(--ink)' }}>
                    {formatMoney(r.spent)}
                  </span>
                  <span style={{ color: 'var(--muted-soft)' }}> / {formatMoney(r.budget)}</span>
                </span>
              </div>
              <span
                className="flex w-full"
                style={{ height: 7, borderRadius: 4, background: 'var(--hairline)', overflow: 'hidden' }}
              >
                <span
                  style={{
                    width: `${filled}%`,
                    background: r.over ? 'var(--danger)' : r.category.base,
                    transition: 'width 300ms ease-out',
                  }}
                />
                {overflow > 0 && <span style={{ width: `${overflow}%`, background: 'var(--danger-text)' }} />}
              </span>
              {r.over && (
                <span
                  className="mt-1.5 inline-flex items-center rounded-full"
                  style={{
                    background: 'var(--danger-tint)',
                    color: 'var(--danger-text)',
                    fontSize: 10,
                    fontWeight: 500,
                    padding: '2px 7px',
                  }}
                >
                  {formatMoney(r.spent - r.budget)} over
                </span>
              )}
            </button>
            <button
              type="button"
              aria-label={`Edit the ${r.expense.name} envelope`}
              onClick={() => onEdit(r)}
              className="grid shrink-0 place-items-center"
              style={{ width: 28, height: 28, borderRadius: 9, color: 'var(--muted-soft)' }}
            >
              <Icon name="pencil" size={14} />
            </button>
          </div>
        )
      })}
    </div>
  )
}

export { formatMoneyShort }
