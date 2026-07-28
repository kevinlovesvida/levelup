import { useEffect, useState } from 'react'
import { BottomSheet } from './BottomSheet'
import { Icon } from './Icon'
import type { IconName } from './Icon'
import { DayOfWeekPicker } from './DayOfWeekPicker'
import { SectionLabel } from './Primitives'
import { dayPart } from '../lib/date'
import { useStore } from '../store/useStore'
import type { Goal, Task, Track } from '../types'

export const sheetField: React.CSSProperties = {
  width: '100%',
  background: 'var(--paper)',
  border: '1px solid var(--hairline)',
  borderRadius: 12,
  padding: '11px 12px',
  fontSize: 13,
  color: 'var(--ink)',
}

const primary: React.CSSProperties = {
  background: 'var(--ember)',
  borderRadius: 14,
  padding: '14px 16px',
  fontSize: 13,
  marginTop: 18,
}

function DangerRow({
  label,
  confirmText,
  onConfirm,
}: {
  label: string
  confirmText: string
  onConfirm: () => void
}) {
  const [armed, setArmed] = useState(false)
  useEffect(() => setArmed(false), [label])
  if (!armed) {
    return (
      <button
        type="button"
        onClick={() => setArmed(true)}
        className="flex w-full items-center justify-center"
        style={{ gap: 6, fontSize: 12, color: 'var(--danger-text)', padding: '12px 0 2px' }}
      >
        <Icon name="trash" size={13} />
        {label}
      </button>
    )
  }
  return (
    <div style={{ marginTop: 12 }}>
      <p style={{ fontSize: 11, color: 'var(--danger-text)', textAlign: 'center', lineHeight: 1.45 }}>
        {confirmText}
      </p>
      <div className="flex" style={{ gap: 8, marginTop: 9 }}>
        <button
          type="button"
          onClick={() => setArmed(false)}
          className="flex-1 bg-card font-medium"
          style={{ border: '1px solid var(--hairline-strong)', borderRadius: 12, padding: 11, fontSize: 12 }}
        >
          Keep it
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="flex-1 font-medium"
          style={{
            background: 'var(--danger-tint)',
            color: 'var(--danger-text)',
            border: '1px solid var(--danger)',
            borderRadius: 12,
            padding: 11,
            fontSize: 12,
          }}
        >
          Remove
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Task editor — add or change one daily task on a goal
// ---------------------------------------------------------------------------

const DAILY = [0, 1, 2, 3, 4, 5, 6]

const DAY_PARTS: { id: string; label: string; time: string }[] = [
  { id: 'morning', label: 'Morning', time: '07:00' },
  { id: 'afternoon', label: 'Afternoon', time: '13:00' },
  { id: 'evening', label: 'Evening', time: '19:00' },
]

/** "tick" and "log" are the data model. These are what a person is actually choosing between. */
const CHECK_KINDS: { id: Task['kind']; label: string; hint: string }[] = [
  { id: 'tick', label: 'Tick it off', hint: 'Tap once a day and it is done. Good for meditate, gym, no drinking.' },
  { id: 'log', label: 'Log a number', hint: 'Opens the keypad so you can enter a value — a weight, an amount, pages read.' },
]

export function TaskEditorSheet({
  open,
  onClose,
  goalId,
  editing,
}: {
  open: boolean
  onClose: () => void
  goalId: string
  editing: Task | null
}) {
  const upsertTask = useStore((s) => s.upsertTask)
  const removeTask = useStore((s) => s.removeTask)

  const [title, setTitle] = useState('')
  const [days, setDays] = useState<number[]>(DAILY)
  const [time, setTime] = useState('')
  const [kind, setKind] = useState<Task['kind']>('tick')

  useEffect(() => {
    if (!open) return
    setTitle(editing?.title ?? '')
    setDays(editing?.scheduleDays ?? DAILY)
    setTime(editing?.timeOfDay ?? '')
    setKind(editing?.kind ?? 'tick')
  }, [open, editing])

  const valid = title.trim().length > 0 && days.length > 0

  return (
    <BottomSheet open={open} onClose={onClose} label={editing ? 'Edit task' : 'Add a task'}>
      <div style={{ padding: '6px 15px 0' }}>
        <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em' }}>
          {editing ? 'Edit task' : 'Add a daily task'}
        </h2>

        <div style={{ marginTop: 13 }}>
          <SectionLabel>What you do</SectionLabel>
          <input
            style={{ ...sheetField, marginTop: 8 }}
            aria-label="Task title"
            placeholder="Run 3 miles"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>Which days</SectionLabel>
          <div style={{ marginTop: 8 }}>
            <DayOfWeekPicker value={days} onChange={setDays} />
          </div>
          {days.length === 0 && (
            <p style={{ fontSize: 10.5, color: 'var(--danger-text)', marginTop: 6 }}>Pick at least one day.</p>
          )}
        </div>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>When</SectionLabel>
          <div className="flex flex-wrap items-center" style={{ gap: 5, marginTop: 8 }}>
            {DAY_PARTS.map((p) => {
              const on = !!time && dayPart(time) === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTime(p.time)}
                  style={{
                    borderRadius: 999,
                    padding: '6px 12px',
                    fontSize: 11,
                    fontWeight: on ? 600 : 500,
                    background: on ? 'var(--ember-tint)' : 'var(--paper)',
                    color: on ? 'var(--ember-text)' : 'var(--muted)',
                    border: `1px solid ${on ? 'var(--ember)' : 'var(--hairline)'}`,
                    transition: 'all 200ms ease-out',
                  }}
                >
                  {p.label}
                </button>
              )
            })}
            <button
              type="button"
              aria-pressed={!time}
              onClick={() => setTime('')}
              style={{
                borderRadius: 999,
                padding: '6px 12px',
                fontSize: 11,
                fontWeight: !time ? 600 : 500,
                background: !time ? 'var(--ink)' : 'var(--paper)',
                color: !time ? '#fff' : 'var(--muted)',
                border: `1px solid ${!time ? 'var(--ink)' : 'var(--hairline)'}`,
              }}
            >
              Any time
            </button>
            {time && (
              <input
                type="time"
                aria-label="Exact time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="font-num"
                style={{
                  background: 'var(--paper)',
                  border: '1px solid var(--hairline)',
                  borderRadius: 999,
                  padding: '5px 11px',
                  fontSize: 11,
                  color: 'var(--ink)',
                }}
              />
            )}
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>How you check it off</SectionLabel>
          <div className="flex" style={{ gap: 6, marginTop: 8 }}>
            {CHECK_KINDS.map((k) => {
              const on = kind === k.id
              return (
                <button
                  key={k.id}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${k.label} — ${k.hint}`}
                  onClick={() => setKind(k.id)}
                  className="flex-1"
                  style={{
                    borderRadius: 12,
                    padding: '10px 8px',
                    fontSize: 12,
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
          <p style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 7, lineHeight: 1.45 }}>
            {CHECK_KINDS.find((k) => k.id === kind)?.hint}
          </p>
        </div>

        <button
          type="button"
          disabled={!valid}
          onClick={() => {
            if (!valid) return
            upsertTask({
              id: editing?.id ?? `t-${Date.now()}`,
              goalId,
              title: title.trim(),
              scheduleDays: days.slice().sort((a, b) => a - b),
              timeOfDay: time || undefined,
              kind,
            })
            onClose()
          }}
          className="w-full font-medium text-white"
          style={{ ...primary, opacity: valid ? 1 : 0.4 }}
        >
          {editing ? 'Save changes' : 'Add task'}
        </button>

        {editing && (
          <DangerRow
            label="Remove this task"
            confirmText={`This removes ${editing.title} and everything you logged against it.`}
            onConfirm={() => {
              removeTask(editing.id)
              onClose()
            }}
          />
        )}
      </div>
    </BottomSheet>
  )
}

// ---------------------------------------------------------------------------
// Goal editor — the things you can change after a goal is running
// ---------------------------------------------------------------------------

export function GoalEditorSheet({
  open,
  onClose,
  goal,
}: {
  open: boolean
  onClose: () => void
  goal: Goal
}) {
  const updateGoal = useStore((s) => s.updateGoal)
  const tracks = useStore((s) => s.tracks)

  const [title, setTitle] = useState(goal.title)
  const [why, setWhy] = useState(goal.why ?? '')
  const [trackId, setTrackId] = useState(goal.trackId)
  const [windowDays, setWindowDays] = useState(goal.windowDays)
  const [target, setTarget] = useState(goal.targetValue != null ? String(goal.targetValue) : '')

  useEffect(() => {
    if (!open) return
    setTitle(goal.title)
    setWhy(goal.why ?? '')
    setTrackId(goal.trackId)
    setWindowDays(goal.windowDays)
    setTarget(goal.targetValue != null ? String(goal.targetValue) : '')
  }, [open, goal])

  const valid = title.trim().length > 0 && windowDays >= 3

  return (
    <BottomSheet open={open} onClose={onClose} label="Edit goal">
      <div style={{ padding: '6px 15px 0' }}>
        <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em' }}>
          Edit goal
        </h2>

        <div style={{ marginTop: 13 }}>
          <SectionLabel>Title</SectionLabel>
          <input
            style={{ ...sheetField, marginTop: 8 }}
            aria-label="Goal title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>Why it matters</SectionLabel>
          <textarea
            style={{ ...sheetField, marginTop: 8, minHeight: 64, lineHeight: 1.5, resize: 'none' }}
            aria-label="Why this matters"
            placeholder="Shown to you on the days you want to quit"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
          />
        </div>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>Track</SectionLabel>
          <div className="flex flex-wrap" style={{ gap: 5, marginTop: 8 }}>
            {tracks.map((t) => {
              const on = trackId === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTrackId(t.id)}
                  className="flex items-center gap-1.5"
                  style={{
                    borderRadius: 999,
                    padding: '6px 11px',
                    fontSize: 11,
                    fontWeight: on ? 600 : 500,
                    background: on ? t.base : 'var(--paper)',
                    color: on ? '#fff' : t.text,
                    border: `1px solid ${on ? t.base : t.tint}`,
                  }}
                >
                  <Icon name={t.icon as IconName} size={12} />
                  {t.name}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex" style={{ gap: 8, marginTop: 14 }}>
          <div className="flex-1">
            <SectionLabel>Window</SectionLabel>
            <div
              className="flex items-center justify-between"
              style={{ ...sheetField, marginTop: 8, padding: '6px 8px' }}
            >
              <RoundBtn icon="minus" label="Shorter window" disabled={windowDays <= 3} onClick={() => setWindowDays((w) => Math.max(3, w - 1))} />
              <span className="font-num font-bold" style={{ fontSize: 15 }}>
                {windowDays}d
              </span>
              <RoundBtn icon="plus" label="Longer window" disabled={windowDays >= 365} onClick={() => setWindowDays((w) => Math.min(365, w + 1))} />
            </div>
          </div>
          {goal.metricType !== 'checklist' && (
            <div className="flex-1">
              <SectionLabel>Target</SectionLabel>
              <input
                inputMode="decimal"
                style={{ ...sheetField, marginTop: 8 }}
                aria-label="Target value"
                value={target}
                onChange={(e) => setTarget(e.target.value.replace(/[^0-9.]/g, ''))}
              />
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={!valid}
          onClick={() => {
            if (!valid) return
            updateGoal(goal.id, {
              title: title.trim(),
              why: why.trim() || undefined,
              trackId,
              windowDays,
              targetValue: goal.metricType === 'checklist' ? undefined : Number(target) || goal.targetValue,
            })
            onClose()
          }}
          className="w-full font-medium text-white"
          style={{ ...primary, opacity: valid ? 1 : 0.4 }}
        >
          Save changes
        </button>
      </div>
    </BottomSheet>
  )
}

// ---------------------------------------------------------------------------
// Track editor — custom tracks
// ---------------------------------------------------------------------------

/** Preset swatches, each with a tint and an on-tint text colour that passes contrast. */
const SWATCHES: { base: string; tint: string; text: string }[] = [
  { base: '#FF5A2B', tint: '#FFF0EA', text: '#993C1D' },
  { base: '#7B5CFF', tint: '#EFEDFE', text: '#534AB7' },
  { base: '#10B981', tint: '#E2F6EF', text: '#0F6E56' },
  { base: '#F2A93B', tint: '#FCF0DA', text: '#854F0B' },
  { base: '#3B8EF0', tint: '#E7F1FC', text: '#185FA5' },
  { base: '#EE4C8B', tint: '#FCEAF1', text: '#993556' },
  { base: '#4FA3A0', tint: '#E4F2F1', text: '#14615F' },
  { base: '#8B7AA8', tint: '#F0EDF5', text: '#574769' },
]

const TRACK_ICONS: IconName[] = ['barbell', 'brain', 'wallet', 'flame', 'tool', 'heart', 'target', 'sparkles']

export function TrackEditorSheet({
  open,
  onClose,
  editing,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  editing: Track | null
  onCreated?: (track: Track) => void
}) {
  const upsertTrack = useStore((s) => s.upsertTrack)
  const removeTrack = useStore((s) => s.removeTrack)
  const goals = useStore((s) => s.goals)

  const [name, setName] = useState('')
  const [swatch, setSwatch] = useState(0)
  const [icon, setIcon] = useState<IconName>('target')

  useEffect(() => {
    if (!open) return
    setName(editing?.name ?? '')
    setIcon((editing?.icon as IconName) ?? 'target')
    const idx = SWATCHES.findIndex((s) => s.base === editing?.base)
    setSwatch(idx >= 0 ? idx : 0)
  }, [open, editing])

  const valid = name.trim().length > 0
  const inUse = editing ? goals.some((g) => g.trackId === editing.id) : false

  return (
    <BottomSheet open={open} onClose={onClose} label={editing ? 'Edit track' : 'New track'}>
      <div style={{ padding: '6px 15px 0' }}>
        <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em' }}>
          {editing ? 'Edit track' : 'New track'}
        </h2>
        <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>
          A part of your life. Its colour follows every goal you put in it.
        </p>

        <div style={{ marginTop: 13 }}>
          <SectionLabel>Name</SectionLabel>
          <input
            style={{ ...sheetField, marginTop: 8 }}
            aria-label="Track name"
            placeholder="Home"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>Colour</SectionLabel>
          <div className="flex flex-wrap" style={{ gap: 8, marginTop: 8 }}>
            {SWATCHES.map((s, i) => (
              <button
                key={s.base}
                type="button"
                aria-label={`Colour ${i + 1}`}
                aria-pressed={swatch === i}
                onClick={() => setSwatch(i)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 10,
                  background: s.base,
                  boxShadow: swatch === i ? '0 0 0 2px var(--card), 0 0 0 4px var(--ink)' : 'none',
                }}
              />
            ))}
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>Icon</SectionLabel>
          <div className="flex flex-wrap" style={{ gap: 6, marginTop: 8 }}>
            {TRACK_ICONS.map((n) => {
              const on = icon === n
              return (
                <button
                  key={n}
                  type="button"
                  aria-label={`Icon ${n}`}
                  aria-pressed={on}
                  onClick={() => setIcon(n)}
                  className="grid place-items-center"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 11,
                    background: on ? SWATCHES[swatch].tint : 'var(--paper)',
                    color: on ? SWATCHES[swatch].text : 'var(--muted-soft)',
                    border: `1px solid ${on ? SWATCHES[swatch].base : 'var(--hairline)'}`,
                  }}
                >
                  <Icon name={n} size={16} />
                </button>
              )
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={!valid}
          onClick={() => {
            if (!valid) return
            const track: Track = {
              id: editing?.id ?? `tr-${Date.now()}`,
              name: name.trim(),
              ...SWATCHES[swatch],
              icon,
            }
            upsertTrack(track)
            onCreated?.(track)
            onClose()
          }}
          className="w-full font-medium text-white"
          style={{ ...primary, opacity: valid ? 1 : 0.4 }}
        >
          {editing ? 'Save changes' : 'Create track'}
        </button>

        {editing &&
          (inUse ? (
            <p style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 10, textAlign: 'center' }}>
              Goals are using this track, so it cannot be removed.
            </p>
          ) : (
            <DangerRow
              label="Remove this track"
              confirmText={`Nothing is using ${editing.name}, so this is safe.`}
              onConfirm={() => {
                removeTrack(editing.id)
                onClose()
              }}
            />
          ))}
      </div>
    </BottomSheet>
  )
}

// ---------------------------------------------------------------------------
// One picker for every "row with a value and a chevron"
// ---------------------------------------------------------------------------

export function OptionSheet({
  open,
  onClose,
  title,
  hint,
  options,
  value,
  onPick,
}: {
  open: boolean
  onClose: () => void
  title: string
  hint?: string
  options: { value: string; label: string; hint?: string }[]
  value: string
  onPick: (v: string) => void
}) {
  return (
    <BottomSheet open={open} onClose={onClose} label={title}>
      <div style={{ padding: '6px 15px 0' }}>
        <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em' }}>
          {title}
        </h2>
        {hint && <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>{hint}</p>}
        <div className="flex flex-col" style={{ gap: 6, marginTop: 13 }}>
          {options.map((o) => {
            const on = o.value === value
            return (
              <button
                key={o.value}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  onPick(o.value)
                  onClose()
                }}
                className="flex w-full items-center border bg-card text-left"
                style={{
                  gap: 10,
                  borderRadius: 14,
                  borderColor: on ? 'var(--ember)' : 'var(--hairline)',
                  borderWidth: on ? 1.5 : 1,
                  background: on ? 'var(--ember-tint)' : 'var(--card)',
                  padding: '12px 13px',
                }}
              >
                <span className="flex-1">
                  <span
                    className="block"
                    style={{ fontSize: 12.5, fontWeight: on ? 600 : 500, color: on ? 'var(--ember-text)' : 'var(--ink)' }}
                  >
                    {o.label}
                  </span>
                  {o.hint && (
                    <span
                      className="block"
                      style={{ fontSize: 10.5, color: on ? 'var(--ember-text)' : 'var(--muted)', marginTop: 1 }}
                    >
                      {o.hint}
                    </span>
                  )}
                </span>
                {on && <Icon name="check" size={15} strokeWidth={2.4} className="text-[color:var(--ember)]" />}
              </button>
            )
          })}
        </div>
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
