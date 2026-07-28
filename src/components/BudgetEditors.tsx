import { useEffect, useState } from 'react'
import { BottomSheet } from './BottomSheet'
import { Icon } from './Icon'
import type { IconName } from './Icon'
import { Toggle } from './Toggle'
import { SectionLabel } from './Primitives'
import { useData, useStore } from '../store/useStore'
import { BUDGET_CATEGORIES } from '../lib/budget'
import { ordinal } from '../lib/date'
import type { Expense, ExpenseKind, IncomeSource } from '../types'

/**
 * Setup forms use ordinary text inputs and the OS keyboard.
 *
 * The custom keypad rule is about the *daily* interaction — logging a spend, logging a weight —
 * where the OS keyboard is the wrong shape for a one-tap job. Naming a bill means you are already
 * typing, so a form is the right instrument here.
 */

const KINDS: { id: ExpenseKind; label: string; hint: string }[] = [
  { id: 'fixed', label: 'Bill', hint: 'Same amount, same day each month' },
  { id: 'variable', label: 'Limit', hint: 'A monthly cap you spend against' },
  { id: 'saving', label: 'Saving', hint: 'Money you move to yourself' },
]

const field: React.CSSProperties = {
  width: '100%',
  background: 'var(--paper)',
  border: '1px solid var(--hairline)',
  borderRadius: 12,
  padding: '11px 12px',
  fontSize: 13,
  color: 'var(--ink)',
}

function blankExpense(): Expense {
  return { id: `x-${Date.now()}`, name: '', kind: 'fixed', categoryId: 'housing', amount: 0, dueDay: 1, autopay: false }
}

export function ExpenseEditorSheet({
  open,
  onClose,
  editing,
  defaultKind,
}: {
  open: boolean
  onClose: () => void
  /** null means create. */
  editing: Expense | null
  defaultKind?: ExpenseKind
}) {
  const d = useData()
  const upsertExpense = useStore((s) => s.upsertExpense)
  const removeExpense = useStore((s) => s.removeExpense)

  const [draft, setDraft] = useState<Expense>(blankExpense)
  const [amountText, setAmountText] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    const base = editing ?? { ...blankExpense(), kind: defaultKind ?? 'fixed' }
    setDraft(base)
    setAmountText(base.amount ? String(base.amount) : '')
    setConfirmDelete(false)
  }, [open, editing, defaultKind])

  const set = <K extends keyof Expense>(k: K, v: Expense[K]) => setDraft((x) => ({ ...x, [k]: v }))
  const amount = Number(amountText)
  const valid = draft.name.trim().length > 0 && Number.isFinite(amount) && amount > 0
  const needsDueDay = draft.kind !== 'variable'

  const savingGoals = d.goals.filter((g) => g.status === 'active' && g.trackId === 'wealth')

  const save = () => {
    if (!valid) return
    upsertExpense({
      ...draft,
      name: draft.name.trim(),
      amount: Math.round(amount * 100) / 100,
      dueDay: needsDueDay ? draft.dueDay : undefined,
      autopay: draft.kind === 'fixed' ? draft.autopay : undefined,
      goalId: draft.kind === 'saving' ? draft.goalId : undefined,
    })
    onClose()
  }

  return (
    <BottomSheet open={open} onClose={onClose} label={editing ? 'Edit line' : 'Add to your budget'}>
      <div style={{ padding: '6px 15px 0' }}>
        <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em' }}>
          {editing ? `Edit ${editing.name}` : 'Add to your budget'}
        </h2>

        <div style={{ marginTop: 13 }}>
          <SectionLabel>What is it</SectionLabel>
          <div className="flex" style={{ gap: 5, marginTop: 8 }}>
            {KINDS.map((k) => {
              const on = draft.kind === k.id
              return (
                <button
                  key={k.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set('kind', k.id)}
                  className="flex-1"
                  style={{
                    borderRadius: 12,
                    padding: '9px 6px',
                    fontSize: 11.5,
                    fontWeight: on ? 600 : 500,
                    background: on ? 'var(--ink)' : 'var(--paper)',
                    color: on ? '#fff' : 'var(--muted)',
                    border: `1px solid ${on ? 'var(--ink)' : 'var(--hairline)'}`,
                    transition: 'all 200ms ease-out',
                  }}
                >
                  {k.label}
                </button>
              )
            })}
          </div>
          <p style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 6 }}>
            {KINDS.find((k) => k.id === draft.kind)?.hint}
          </p>
        </div>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>Name</SectionLabel>
          <input
            style={{ ...field, marginTop: 8 }}
            aria-label="Name"
            placeholder={draft.kind === 'variable' ? 'Groceries' : draft.kind === 'saving' ? 'Emergency fund' : 'Rent'}
            value={draft.name}
            onChange={(e) => set('name', e.target.value)}
          />
        </div>

        <div className="flex" style={{ gap: 8, marginTop: 14 }}>
          <div className="flex-1">
            <SectionLabel>{draft.kind === 'variable' ? 'Monthly budget' : 'Amount'}</SectionLabel>
            <div
              className="flex items-center"
              style={{ ...field, marginTop: 8, gap: 4, padding: '9px 12px' }}
            >
              <span className="font-num font-bold" style={{ fontSize: 17, color: 'var(--muted)' }}>
                $
              </span>
              <input
                inputMode="decimal"
                aria-label="Amount in dollars"
                placeholder="0"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value.replace(/[^0-9.]/g, ''))}
                className="font-num w-full bg-transparent font-bold"
                style={{ fontSize: 17, letterSpacing: '-0.02em' }}
              />
            </div>
          </div>

          {needsDueDay && (
            <div style={{ width: 128 }}>
              <SectionLabel>Due day</SectionLabel>
              <div
                className="flex items-center justify-between"
                style={{ ...field, marginTop: 8, padding: '6px 8px', gap: 2 }}
              >
                <RoundBtn
                  icon="minus"
                  label="Earlier in the month"
                  disabled={(draft.dueDay ?? 1) <= 1}
                  onClick={() => set('dueDay', Math.max(1, (draft.dueDay ?? 1) - 1))}
                />
                <span className="font-num font-bold" style={{ fontSize: 14 }}>
                  {ordinal(draft.dueDay ?? 1)}
                </span>
                <RoundBtn
                  icon="plus"
                  label="Later in the month"
                  disabled={(draft.dueDay ?? 1) >= 31}
                  onClick={() => set('dueDay', Math.min(31, (draft.dueDay ?? 1) + 1))}
                />
              </div>
            </div>
          )}
        </div>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>Category</SectionLabel>
          <div className="flex flex-wrap" style={{ gap: 5, marginTop: 8 }}>
            {BUDGET_CATEGORIES.map((c) => {
              const on = draft.categoryId === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set('categoryId', c.id)}
                  className="flex items-center gap-1.5"
                  style={{
                    borderRadius: 999,
                    padding: '6px 11px',
                    fontSize: 11,
                    fontWeight: on ? 600 : 500,
                    background: on ? c.base : 'var(--paper)',
                    color: on ? '#fff' : c.text,
                    border: `1px solid ${on ? c.base : c.tint}`,
                    transition: 'all 200ms ease-out',
                  }}
                >
                  <Icon name={c.icon as IconName} size={12} />
                  {c.name}
                </button>
              )
            })}
          </div>
        </div>

        {draft.kind === 'fixed' && (
          <div
            className="flex items-center"
            style={{ gap: 10, marginTop: 14, background: 'var(--paper)', borderRadius: 12, padding: '11px 12px' }}
          >
            <div className="flex-1">
              <div style={{ fontSize: 12, fontWeight: 500 }}>Autopay</div>
              <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 1 }}>Clears itself on the due day</div>
            </div>
            <Toggle checked={!!draft.autopay} onChange={(v) => set('autopay', v)} label="Autopay" />
          </div>
        )}

        {draft.kind === 'saving' && savingGoals.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <SectionLabel>Feeds a goal</SectionLabel>
            <div className="flex flex-wrap" style={{ gap: 5, marginTop: 8 }}>
              <Chip label="Nothing" on={!draft.goalId} onClick={() => set('goalId', undefined)} />
              {savingGoals.map((g) => (
                <Chip
                  key={g.id}
                  label={g.title}
                  on={draft.goalId === g.id}
                  onClick={() => set('goalId', g.id)}
                />
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={!valid}
          onClick={save}
          className="w-full font-medium text-white"
          style={{
            background: 'var(--ember)',
            borderRadius: 14,
            padding: '14px 16px',
            fontSize: 13,
            marginTop: 18,
            opacity: valid ? 1 : 0.4,
          }}
        >
          {editing ? 'Save changes' : 'Add it'}
        </button>

        {!valid && (
          <p style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 8, textAlign: 'center' }}>
            Needs a name and an amount above zero.
          </p>
        )}

        {editing &&
          (confirmDelete ? (
            <div style={{ marginTop: 12 }}>
              <p style={{ fontSize: 11, color: 'var(--danger-text)', textAlign: 'center', lineHeight: 1.45 }}>
                This removes {editing.name} and its payment history.
              </p>
              <div className="flex" style={{ gap: 8, marginTop: 9 }}>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="flex-1 bg-card font-medium"
                  style={{ border: '1px solid var(--hairline-strong)', borderRadius: 12, padding: '11px', fontSize: 12 }}
                >
                  Keep it
                </button>
                <button
                  type="button"
                  onClick={() => {
                    removeExpense(editing.id)
                    onClose()
                  }}
                  className="flex-1 font-medium"
                  style={{
                    background: 'var(--danger-tint)',
                    color: 'var(--danger-text)',
                    border: '1px solid var(--danger)',
                    borderRadius: 12,
                    padding: '11px',
                    fontSize: 12,
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex w-full items-center justify-center"
              style={{ gap: 6, fontSize: 12, color: 'var(--danger-text)', padding: '12px 0 2px' }}
            >
              <Icon name="trash" size={13} />
              Remove this line
            </button>
          ))}
      </div>
    </BottomSheet>
  )
}

// ---------------------------------------------------------------------------

export function IncomeEditorSheet({
  open,
  onClose,
  editing,
}: {
  open: boolean
  onClose: () => void
  editing: IncomeSource | null
}) {
  const upsertIncome = useStore((s) => s.upsertIncome)
  const removeIncome = useStore((s) => s.removeIncome)

  const [draft, setDraft] = useState<IncomeSource>({ id: '', name: '', amount: 0, dayOfMonth: 1 })
  const [amountText, setAmountText] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    const base = editing ?? { id: `i-${Date.now()}`, name: '', amount: 0, dayOfMonth: 1 }
    setDraft(base)
    setAmountText(base.amount ? String(base.amount) : '')
    setConfirmDelete(false)
  }, [open, editing])

  const amount = Number(amountText)
  const valid = draft.name.trim().length > 0 && Number.isFinite(amount) && amount > 0

  return (
    <BottomSheet open={open} onClose={onClose} label={editing ? 'Edit income' : 'Add income'}>
      <div style={{ padding: '6px 15px 0' }}>
        <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em' }}>
          {editing ? `Edit ${editing.name}` : 'Add income'}
        </h2>
        <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>
          What you expect in a typical month. Average it if it varies.
        </p>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>Name</SectionLabel>
          <input
            style={{ ...field, marginTop: 8 }}
            aria-label="Income name"
            placeholder="Salary"
            value={draft.name}
            onChange={(e) => setDraft((x) => ({ ...x, name: e.target.value }))}
          />
        </div>

        <div className="flex" style={{ gap: 8, marginTop: 14 }}>
          <div className="flex-1">
            <SectionLabel>Amount</SectionLabel>
            <div className="flex items-center" style={{ ...field, marginTop: 8, gap: 4, padding: '9px 12px' }}>
              <span className="font-num font-bold" style={{ fontSize: 17, color: 'var(--muted)' }}>
                $
              </span>
              <input
                inputMode="decimal"
                aria-label="Amount in dollars"
                placeholder="0"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value.replace(/[^0-9.]/g, ''))}
                className="font-num w-full bg-transparent font-bold"
                style={{ fontSize: 17, letterSpacing: '-0.02em' }}
              />
            </div>
          </div>
          <div style={{ width: 128 }}>
            <SectionLabel>Paid on</SectionLabel>
            <div
              className="flex items-center justify-between"
              style={{ ...field, marginTop: 8, padding: '6px 8px', gap: 2 }}
            >
              <RoundBtn
                icon="minus"
                label="Earlier in the month"
                disabled={draft.dayOfMonth <= 1}
                onClick={() => setDraft((x) => ({ ...x, dayOfMonth: Math.max(1, x.dayOfMonth - 1) }))}
              />
              <span className="font-num font-bold" style={{ fontSize: 14 }}>
                {ordinal(draft.dayOfMonth)}
              </span>
              <RoundBtn
                icon="plus"
                label="Later in the month"
                disabled={draft.dayOfMonth >= 31}
                onClick={() => setDraft((x) => ({ ...x, dayOfMonth: Math.min(31, x.dayOfMonth + 1) }))}
              />
            </div>
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>Note</SectionLabel>
          <input
            style={{ ...field, marginTop: 8 }}
            aria-label="Note"
            placeholder="Direct deposit"
            value={draft.note ?? ''}
            onChange={(e) => setDraft((x) => ({ ...x, note: e.target.value }))}
          />
        </div>

        <button
          type="button"
          disabled={!valid}
          onClick={() => {
            if (!valid) return
            upsertIncome({
              ...draft,
              name: draft.name.trim(),
              amount: Math.round(amount * 100) / 100,
              note: draft.note?.trim() || undefined,
            })
            onClose()
          }}
          className="w-full font-medium text-white"
          style={{
            background: 'var(--ember)',
            borderRadius: 14,
            padding: '14px 16px',
            fontSize: 13,
            marginTop: 18,
            opacity: valid ? 1 : 0.4,
          }}
        >
          {editing ? 'Save changes' : 'Add it'}
        </button>

        {editing &&
          (confirmDelete ? (
            <div className="flex" style={{ gap: 8, marginTop: 12 }}>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="flex-1 bg-card font-medium"
                style={{ border: '1px solid var(--hairline-strong)', borderRadius: 12, padding: '11px', fontSize: 12 }}
              >
                Keep it
              </button>
              <button
                type="button"
                onClick={() => {
                  removeIncome(editing.id)
                  onClose()
                }}
                className="flex-1 font-medium"
                style={{
                  background: 'var(--danger-tint)',
                  color: 'var(--danger-text)',
                  border: '1px solid var(--danger)',
                  borderRadius: 12,
                  padding: '11px',
                  fontSize: 12,
                }}
              >
                Remove
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex w-full items-center justify-center"
              style={{ gap: 6, fontSize: 12, color: 'var(--danger-text)', padding: '12px 0 2px' }}
            >
              <Icon name="trash" size={13} />
              Remove this source
            </button>
          ))}
      </div>
    </BottomSheet>
  )
}

function RoundBtn({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: IconName
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid place-items-center"
      style={{
        width: 26,
        height: 26,
        borderRadius: 8,
        background: 'var(--card)',
        border: '1px solid var(--hairline)',
        opacity: disabled ? 0.35 : 1,
      }}
    >
      <Icon name={icon} size={13} strokeWidth={2.2} />
    </button>
  )
}

function Chip({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      style={{
        borderRadius: 999,
        padding: '6px 11px',
        fontSize: 11,
        fontWeight: on ? 600 : 500,
        background: on ? 'var(--ink)' : 'var(--paper)',
        color: on ? '#fff' : 'var(--muted)',
        border: `1px solid ${on ? 'var(--ink)' : 'var(--hairline)'}`,
      }}
    >
      {label}
    </button>
  )
}
