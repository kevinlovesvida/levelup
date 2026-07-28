import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Reorder, useDragControls, useReducedMotion } from 'framer-motion'
import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { WizardProgress } from '../components/WizardProgress'
import { DayOfWeekPicker } from '../components/DayOfWeekPicker'
import { DashedButton, SectionLabel } from '../components/Primitives'
import { InsightCard } from '../components/InsightCard'
import { TrackEditorSheet } from '../components/Sheets'
import { SignUpSheet } from '../components/SignUpSheet'
import { useIsSignedIn } from '../store/useAuth'
import { useData, useStore } from '../store/useStore'
import { realityCheck } from '../lib/derive'
import { addISO, dayPart, daysBetween, formatSchedule, formatShort, formatTime } from '../lib/date'
import type { Goal, MetricType, Task } from '../types'

type Draft = {
  title: string
  trackId: string
  why: string
  metricType: MetricType
  startValue: string
  targetValue: string
  unit: string
  habitTarget: string
  hoursTarget: string
  checklist: string[]
  windowDays: number
  windowMode: 'preset' | 'days' | 'dates'
  startDate: string
  endDate: string
  customUnit: boolean
  tasks: DraftTask[]
}

type DraftTask = { id: string; title: string; days: number[]; time?: string }

const MAX_TASKS = 5

/** Picking a part of the day is enough for most tasks; the exact time refines it. */
const DAY_PARTS: { id: string; label: string; time: string }[] = [
  { id: 'morning', label: 'Morning', time: '07:00' },
  { id: 'afternoon', label: 'Afternoon', time: '13:00' },
  { id: 'evening', label: 'Evening', time: '19:00' },
]

const PRESET_WINDOWS = [14, 30, 90]
const MIN_WINDOW = 3
const MAX_WINDOW = 365

const METRIC_CARDS: { id: MetricType; icon: IconName; title: string; subtitle: string }[] = [
  { id: 'numeric', icon: 'trending-down', title: 'A number moves', subtitle: 'Weight, savings, pages read' },
  { id: 'habit', icon: 'repeat', title: 'I show up', subtitle: 'Meditate, gym, no drinking' },
  { id: 'checklist', icon: 'list-check', title: 'Steps get done', subtitle: 'A project with a finish line' },
  { id: 'duration', icon: 'clock', title: 'Hours add up', subtitle: 'Practice, study, deep work' },
]

export default function GoalNew() {
  const d = useData()
  const navigate = useNavigate()
  const addGoal = useStore((s) => s.addGoal)
  const { state } = useLocation() as { state?: { trackId?: string } }

  /**
   * Close should undo the navigation that opened this, not guess a destination — the wizard is
   * reachable from Today, from Goals, and from the header +. Falls back to Today when this was
   * the first page of the session.
   */
  const closeWizard = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/')
  }
  const signupDismissed = useStore((s) => s.signupDismissed)
  const dismissSignup = useStore((s) => s.dismissSignup)
  const [step, setStep] = useState(1)
  const [trackOpen, setTrackOpen] = useState(false)
  const [signUpOpen, setSignUpOpen] = useState(false)
  const signedIn = useIsSignedIn()
  const [draft, setDraft] = useState<Draft>({
    title: '',
    trackId: state?.trackId ?? 'body',
    why: '',
    metricType: 'numeric',
    startValue: '',
    targetValue: '',
    unit: 'lbs',
    habitTarget: '30',
    hoursTarget: '40',
    checklist: ['', ''],
    windowDays: 30,
    windowMode: 'preset',
    startDate: '',
    endDate: '',
    customUnit: false,
    tasks: [{ id: 'nt-1', title: '', days: [1, 3, 5], time: '06:30' }],
  })

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((x) => ({ ...x, [key]: value }))
  /** Always derives from the latest tasks, so two fast taps cannot collapse into one. */
  const updateTasks = (fn: (tasks: DraftTask[]) => DraftTask[]) =>
    setDraft((x) => ({ ...x, tasks: fn(x.tasks) }))

  const measureReady = (() => {
    switch (draft.metricType) {
      case 'numeric':
        return (
          draft.startValue.trim() !== '' &&
          draft.targetValue.trim() !== '' &&
          Number(draft.startValue) !== Number(draft.targetValue) &&
          draft.unit.trim() !== ''
        )
      case 'habit':
        return Number(draft.habitTarget) > 0
      case 'duration':
        return Number(draft.hoursTarget) > 0
      case 'checklist':
        return draft.checklist.some((c) => c.trim())
    }
  })()

  const canAdvance =
    step === 1
      ? draft.title.trim().length > 0
      : step === 2
        ? measureReady
        : draft.tasks.some((t) => t.title.trim())

  const submit = () => {
    const id = `g-${Date.now()}`
    const goal: Goal = {
      id,
      trackId: draft.trackId,
      title: draft.title.trim() || 'Untitled goal',
      why: draft.why.trim() || undefined,
      metricType: draft.metricType,
      unit:
        draft.metricType === 'numeric'
          ? draft.unit
          : draft.metricType === 'duration'
            ? 'hours'
            : draft.metricType === 'habit'
              ? 'sessions'
              : undefined,
      startValue: draft.metricType === 'numeric' ? Number(draft.startValue) || 0 : undefined,
      targetValue:
        draft.metricType === 'numeric'
          ? Number(draft.targetValue) || 0
          : draft.metricType === 'habit'
            ? Number(draft.habitTarget) || 0
            : draft.metricType === 'duration'
              ? Number(draft.hoursTarget) || 0
              : undefined,
      direction:
        draft.metricType === 'numeric'
          ? Number(draft.targetValue) < Number(draft.startValue)
            ? 'down'
            : 'up'
          : undefined,
      windowDays: draft.windowDays,
      windowStart: draft.windowMode === 'dates' && draft.startDate ? draft.startDate : d.today,
      status: 'active',
      checklistItems:
        draft.metricType === 'checklist'
          ? draft.checklist.filter((c) => c.trim()).map((title, i) => ({ id: `ci-${i}`, title: title.trim() }))
          : undefined,
    }
    const tasks: Task[] = draft.tasks
      .filter((t) => t.title.trim())
      .map((t, i) => ({
        id: `t-${id}-${i}`,
        goalId: id,
        title: t.title.trim(),
        scheduleDays: t.days.length ? t.days : [0, 1, 2, 3, 4, 5, 6],
        timeOfDay: t.time,
        kind: draft.metricType === 'numeric' && i === 0 ? 'log' : 'tick',
      }))
    addGoal(goal, tasks)

    // Everything up to here works without an account. This is the first real commitment, so
    // it is where we ask — and only the first time.
    if (!signedIn && !signupDismissed) {
      setSignUpOpen(true)
      return
    }
    navigate(`/goals/${id}`)
  }

  const finish = () => navigate('/goals')

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <div style={{ padding: 'max(14px, env(safe-area-inset-top)) 14px 0' }}>
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label={step === 1 ? 'Close' : 'Back'}
            onClick={() => (step === 1 ? closeWizard() : setStep(step - 1))}
          >
            <Icon name={step === 1 ? 'x' : 'chevron-left'} size={20} />
          </button>
          <span className="font-num" style={{ fontSize: 11, fontWeight: 500, color: 'var(--muted)' }}>
            {step} of 3
          </span>
        </div>
        <div style={{ marginTop: 12 }}>
          <WizardProgress step={step} total={3} />
        </div>
      </div>

      <div className="flex-1" style={{ padding: '20px 14px 0' }}>
        {step === 1 && <StepName draft={draft} set={set} tracks={d.tracks} onNewTrack={() => setTrackOpen(true)} />}
        {step === 2 && <StepMeasure draft={draft} set={set} ready={measureReady} />}
        {step === 3 && <StepPlan draft={draft} set={set} updateTasks={updateTasks} today={d.today} goalTitle={draft.title.trim()} />}
      </div>

      <div
        style={{
          padding: '14px 14px max(14px, env(safe-area-inset-bottom))',
          position: 'sticky',
          bottom: 0,
          background: 'var(--paper)',
        }}
      >
        <button
          type="button"
          disabled={!canAdvance}
          onClick={() => (step === 3 ? submit() : setStep(step + 1))}
          className="w-full font-medium text-white"
          style={{
            background: step === 3 ? 'var(--ember)' : 'var(--ink)',
            borderRadius: 14,
            padding: '14px 16px',
            fontSize: 13,
            opacity: canAdvance ? 1 : 0.4,
          }}
        >
          {step === 3 ? 'Start goal' : 'Continue'}
        </button>
      </div>

      <TrackEditorSheet
        open={trackOpen}
        onClose={() => setTrackOpen(false)}
        editing={null}
        onCreated={(t) => set('trackId', t.id)}
      />

      <SignUpSheet
        open={signUpOpen}
        onClose={() => {
          // Asked and declined. The You tab stays open as the way back in.
          dismissSignup()
          setSignUpOpen(false)
          finish()
        }}
        onDone={() => {
          setSignUpOpen(false)
          finish()
        }}
        pendingLabel={draft.title.trim()}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <h1 className="font-num font-bold" style={{ fontSize: 21, letterSpacing: '-0.02em' }}>
        {title}
      </h1>
      <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>{subtitle}</p>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  background: 'var(--card)',
  border: '1px solid var(--hairline)',
  borderRadius: 14,
  padding: '13px 14px',
  fontSize: 13,
  color: 'var(--ink)',
}

function StepName({
  draft,
  set,
  tracks,
  onNewTrack,
}: {
  draft: Draft
  set: <K extends keyof Draft>(k: K, v: Draft[K]) => void
  tracks: ReturnType<typeof useData>['tracks']
  onNewTrack: () => void
}) {
  return (
    <>
      <Heading title="What's the goal?" subtitle="The big outcome, not the daily work." />
      <input
        style={inputStyle}
        placeholder="Lose 10 lbs"
        aria-label="Goal title"
        value={draft.title}
        onChange={(e) => set('title', e.target.value)}
      />

      <div style={{ marginTop: 20 }}>
        <SectionLabel>Track</SectionLabel>
        <div className="flex flex-wrap" style={{ gap: 6, marginTop: 9 }}>
          {tracks.map((t) => {
            const on = draft.trackId === t.id
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => set('trackId', t.id)}
                className="flex items-center gap-1.5"
                style={{
                  borderRadius: 999,
                  padding: '7px 13px',
                  fontSize: 11,
                  fontWeight: on ? 600 : 500,
                  background: on ? t.base : 'var(--card)',
                  color: on ? '#fff' : t.text,
                  border: `1px solid ${on ? t.base : t.tint}`,
                  transition: 'all 200ms ease-out',
                }}
              >
                <Icon name={t.icon as IconName} size={13} />
                {t.name}
              </button>
            )
          })}
          <button
            type="button"
            onClick={onNewTrack}
            style={{
              borderRadius: 999,
              padding: '7px 13px',
              fontSize: 11,
              fontWeight: 500,
              color: 'var(--muted)',
              border: '1px dashed var(--hairline-strong)',
            }}
          >
            + New
          </button>
        </div>
      </div>

      <div style={{ marginTop: 20 }}>
        <div className="flex items-baseline justify-between">
          <SectionLabel>Why does this matter?</SectionLabel>
          <span style={{ fontSize: 10, color: 'var(--muted-soft)' }}>optional</span>
        </div>
        <textarea
          style={{ ...inputStyle, marginTop: 9, minHeight: 84, lineHeight: 1.5, resize: 'none' }}
          placeholder="Shown to you on the days you want to quit"
          aria-label="Why this matters"
          value={draft.why}
          onChange={(e) => set('why', e.target.value)}
        />
      </div>
    </>
  )
}

function StepMeasure({
  draft,
  set,
  ready,
}: {
  draft: Draft
  set: <K extends keyof Draft>(k: K, v: Draft[K]) => void
  ready: boolean
}) {
  return (
    <>
      <Heading title="How do we know you're winning?" subtitle="This picks your chart and check-in." />
      <div className="flex flex-col" style={{ gap: 8 }}>
        {METRIC_CARDS.map((card) => {
          const on = draft.metricType === card.id
          return (
            <div
              key={card.id}
              className="bg-card"
              style={{
                borderRadius: 20,
                border: on ? '1.5px solid var(--ember)' : '1px solid var(--hairline)',
                padding: on ? '13px 14px 14px' : 13,
                transition: 'border-color 200ms ease-out',
              }}
            >
              <button
                type="button"
                aria-pressed={on}
                aria-label={`${card.title} — ${card.subtitle}`}
                onClick={() => set('metricType', card.id)}
                className="flex w-full items-center text-left"
                style={{ gap: 11 }}
              >
                <span
                  className="grid shrink-0 place-items-center"
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 10,
                    background: on ? 'var(--ember-tint)' : 'var(--paper)',
                    color: on ? 'var(--ember)' : 'var(--muted)',
                  }}
                >
                  <Icon name={card.icon} size={16} />
                </span>
                <span className="flex-1">
                  <span className="block" style={{ fontSize: 13, fontWeight: 600 }}>
                    {card.title}
                  </span>
                  <span className="block" style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 1 }}>
                    {card.subtitle}
                  </span>
                </span>
              </button>

              {on && card.id === 'numeric' && (
                <div style={{ marginTop: 13 }}>
                  <div className="flex" style={{ gap: 8 }}>
                    <NumberTile
                      label="Start"
                      value={draft.startValue}
                      onChange={(v) => set('startValue', v)}
                      placeholder="198"
                    />
                    <NumberTile
                      label="Target"
                      value={draft.targetValue}
                      onChange={(v) => set('targetValue', v)}
                      placeholder="188"
                      accent
                    />
                  </div>
                  <div className="flex flex-wrap items-center" style={{ gap: 6, marginTop: 9 }}>
                    {['lbs', 'kg'].map((u) => {
                      const on = !draft.customUnit && draft.unit === u
                      return (
                        <button
                          key={u}
                          type="button"
                          aria-pressed={on}
                          onClick={() => {
                            set('customUnit', false)
                            set('unit', u)
                          }}
                          style={{
                            borderRadius: 999,
                            padding: '6px 12px',
                            fontSize: 11,
                            fontWeight: on ? 600 : 500,
                            background: on ? 'var(--ink)' : 'var(--paper)',
                            color: on ? '#fff' : 'var(--muted)',
                          }}
                        >
                          {u}
                        </button>
                      )
                    })}
                    <button
                      type="button"
                      aria-pressed={draft.customUnit}
                      onClick={() => {
                        set('customUnit', true)
                        if (draft.unit === 'lbs' || draft.unit === 'kg') set('unit', '')
                      }}
                      style={{
                        borderRadius: 999,
                        padding: '6px 12px',
                        fontSize: 11,
                        fontWeight: draft.customUnit ? 600 : 500,
                        background: draft.customUnit ? 'var(--ink)' : 'transparent',
                        color: draft.customUnit ? '#fff' : 'var(--muted)',
                        border: draft.customUnit ? '1px solid var(--ink)' : '1px dashed var(--hairline-strong)',
                      }}
                    >
                      Custom
                    </button>
                    {draft.customUnit && (
                      <input
                        aria-label="Custom unit"
                        placeholder="pages, miles, USD"
                        value={draft.unit}
                        onChange={(e) => set('unit', e.target.value)}
                        className="flex-1"
                        style={{
                          minWidth: 110,
                          background: 'var(--paper)',
                          border: '1px solid var(--hairline)',
                          borderRadius: 999,
                          padding: '6px 12px',
                          fontSize: 11,
                        }}
                      />
                    )}
                  </div>
                </div>
              )}

              {on && card.id === 'habit' && (
                <div style={{ marginTop: 13 }}>
                  <NumberTile
                    label="How many days, in total"
                    value={draft.habitTarget}
                    onChange={(v) => set('habitTarget', v)}
                    placeholder="30"
                  />
                  <FieldHint>You pick how long you have on the next step.</FieldHint>
                </div>
              )}

              {on && card.id === 'checklist' && (
                <div className="flex flex-col" style={{ gap: 6, marginTop: 13 }}>
                  {draft.checklist.map((item, i) => (
                    <div key={i} className="flex items-center" style={{ gap: 7 }}>
                      <span
                        className="font-num grid shrink-0 place-items-center font-bold"
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 7,
                          background: 'var(--paper)',
                          color: 'var(--muted)',
                          fontSize: 11,
                        }}
                      >
                        {i + 1}
                      </span>
                      <input
                        style={{ ...inputStyle, background: 'var(--paper)', padding: '10px 12px', fontSize: 12 }}
                        placeholder="Name a step"
                        aria-label={`Step ${i + 1}`}
                        value={item}
                        onChange={(e) => {
                          const next = draft.checklist.slice()
                          next[i] = e.target.value
                          set('checklist', next)
                        }}
                      />
                      {draft.checklist.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove step ${i + 1}`}
                          onClick={() => set('checklist', draft.checklist.filter((_, j) => j !== i))}
                          className="grid shrink-0 place-items-center"
                          style={{ width: 22, height: 22, borderRadius: 7, color: 'var(--muted-soft)' }}
                        >
                          <Icon name="x" size={13} strokeWidth={2} />
                        </button>
                      )}
                    </div>
                  ))}
                  <DashedButton onClick={() => set('checklist', [...draft.checklist, ''])}>
                    <Icon name="plus" size={14} />
                    Add step
                  </DashedButton>
                  <FieldHint>Done when every step is ticked.</FieldHint>
                </div>
              )}

              {on && card.id === 'duration' && (
                <div style={{ marginTop: 13 }}>
                  <NumberTile
                    label="How many hours, in total"
                    value={draft.hoursTarget}
                    onChange={(v) => set('hoursTarget', v)}
                    placeholder="40"
                  />
                  <FieldHint>You pick how long you have on the next step.</FieldHint>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {!ready && (
        <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 12, lineHeight: 1.45 }}>
          {MEASURE_HINT[draft.metricType]}
        </p>
      )}
    </>
  )
}

const MEASURE_HINT: Record<MetricType, string> = {
  numeric: 'Fill in where you are starting and where you want to land — they cannot be the same.',
  habit: 'Say how many days, in total.',
  duration: 'Say how many hours, in total.',
  checklist: 'Name at least one step.',
}

function FieldHint({ children }: { children: React.ReactNode }) {
  return (
    <p style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 8, lineHeight: 1.45 }}>{children}</p>
  )
}

function NumberTile({
  label,
  value,
  onChange,
  placeholder,
  accent,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder: string
  accent?: boolean
}) {
  return (
    <label
      className="flex-1"
      style={{
        background: accent ? 'var(--ember-tint)' : 'var(--paper)',
        borderRadius: 14,
        padding: '9px 12px 10px',
        display: 'block',
      }}
    >
      <span style={{ fontSize: 9, color: accent ? 'var(--ember-text)' : 'var(--muted)' }}>{label}</span>
      <input
        inputMode="decimal"
        aria-label={label}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ''))}
        className="font-num w-full bg-transparent font-bold"
        style={{ fontSize: 20, letterSpacing: '-0.02em', color: accent ? 'var(--ember-text)' : 'var(--ink)', marginTop: 1 }}
      />
    </label>
  )
}

function pillStyle(on: boolean, dashed = false): React.CSSProperties {
  return {
    borderRadius: 999,
    padding: '7px 15px',
    fontSize: 11,
    fontWeight: on ? 600 : 500,
    background: on ? 'var(--ink)' : dashed ? 'transparent' : 'var(--card)',
    color: on ? '#fff' : 'var(--muted)',
    border: on
      ? '1px solid var(--ink)'
      : dashed
        ? '1px dashed var(--hairline-strong)'
        : '1px solid var(--hairline)',
    transition: 'all 200ms ease-out',
  }
}

function DateField({
  label,
  value,
  min,
  onChange,
}: {
  label: string
  value: string
  min?: string
  onChange: (v: string) => void
}) {
  return (
    <label className="flex-1" style={{ display: 'block' }}>
      <span className="block" style={{ fontSize: 9, color: 'var(--muted)', marginBottom: 4 }}>
        {label}
      </span>
      <input
        type="date"
        value={value}
        min={min}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="font-num w-full"
        style={{
          background: 'var(--paper)',
          border: '1px solid var(--hairline)',
          borderRadius: 12,
          padding: '9px 10px',
          fontSize: 12,
          color: 'var(--ink)',
        }}
      />
    </label>
  )
}

/** −/+ around a typed number. Keeps the OS keyboard optional for a value you nudge. */
function Stepper({
  value,
  min,
  max,
  onChange,
}: {
  value: number
  min: number
  max: number
  onChange: (v: number) => void
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v))
  const btn: React.CSSProperties = {
    width: 28,
    height: 28,
    borderRadius: 9,
    background: 'var(--paper)',
    color: 'var(--ink)',
    display: 'grid',
    placeItems: 'center',
  }
  return (
    <div className="flex items-center" style={{ gap: 8 }}>
      <button
        type="button"
        aria-label="Fewer days"
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= min}
        style={{ ...btn, opacity: value <= min ? 0.35 : 1 }}
      >
        <Icon name="minus" size={14} strokeWidth={2.2} />
      </button>
      <input
        inputMode="numeric"
        aria-label="Window length in days"
        value={value}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^0-9]/g, '')
          onChange(digits === '' ? min : clamp(Number(digits)))
        }}
        className="font-num bg-transparent text-center font-bold"
        style={{ width: 42, fontSize: 19, letterSpacing: '-0.02em' }}
      />
      <button
        type="button"
        aria-label="More days"
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        style={{ ...btn, opacity: value >= max ? 0.35 : 1 }}
      >
        <Icon name="plus" size={14} strokeWidth={2.2} />
      </button>
    </div>
  )
}

function StepPlan({
  draft,
  set,
  updateTasks,
  today,
  goalTitle,
}: {
  draft: Draft
  set: <K extends keyof Draft>(k: K, v: Draft[K]) => void
  updateTasks: (fn: (tasks: DraftTask[]) => DraftTask[]) => void
  today: string
  goalTitle: string
}) {
  const reduced = useReducedMotion()

  // The dates are the source of truth in that mode; windowDays follows them.
  useEffect(() => {
    if (draft.windowMode !== 'dates') return
    const from = draft.startDate || today
    const to = draft.endDate || from
    const days = Math.min(MAX_WINDOW, Math.max(MIN_WINDOW, daysBetween(from, to) + 1))
    if (days !== draft.windowDays) set('windowDays', days)
  }, [draft.windowMode, draft.startDate, draft.endDate, draft.windowDays, today, set])

  const check = useMemo(() => {
    if (draft.metricType !== 'numeric') return null
    const start = Number(draft.startValue)
    const target = Number(draft.targetValue)
    if (!draft.startValue || !draft.targetValue) return null
    return realityCheck({ start, target, unit: draft.unit, windowDays: draft.windowDays })
  }, [draft.metricType, draft.startValue, draft.targetValue, draft.unit, draft.windowDays])

  return (
    <>
      <Heading
        title={goalTitle ? `What will you do daily to reach \u201C${goalTitle}\u201D?` : 'What will you do daily?'}
        subtitle="Small enough that a bad day cannot break it."
      />

      <SectionLabel>Window</SectionLabel>
      <div className="flex flex-wrap" style={{ gap: 6, marginTop: 9 }}>
        {PRESET_WINDOWS.map((w) => {
          const on = draft.windowMode === 'preset' && draft.windowDays === w
          return (
            <button
              key={w}
              type="button"
              aria-pressed={on}
              onClick={() => {
                set('windowMode', 'preset')
                set('windowDays', w)
              }}
              className="font-num"
              style={pillStyle(on)}
            >
              {w}d
            </button>
          )
        })}
        <button
          type="button"
          aria-pressed={draft.windowMode === 'days'}
          onClick={() => {
            set('windowMode', 'days')
            if (PRESET_WINDOWS.includes(draft.windowDays)) set('windowDays', 45)
          }}
          className="font-num"
          style={pillStyle(draft.windowMode === 'days', true)}
        >
          Days
        </button>
        <button
          type="button"
          aria-pressed={draft.windowMode === 'dates'}
          onClick={() => {
            set('windowMode', 'dates')
            if (!draft.startDate) set('startDate', today)
            if (!draft.endDate) set('endDate', addISO(draft.startDate || today, draft.windowDays - 1))
          }}
          style={pillStyle(draft.windowMode === 'dates', true)}
        >
          Dates
        </button>
      </div>

      {draft.windowMode === 'days' && (
        <div
          className="flex items-center"
          style={{
            gap: 12,
            marginTop: 10,
            background: 'var(--card)',
            border: '1px solid var(--hairline)',
            borderRadius: 16,
            padding: '10px 12px',
          }}
        >
          <Stepper value={draft.windowDays} min={MIN_WINDOW} max={MAX_WINDOW} onChange={(v) => set('windowDays', v)} />
          <div className="min-w-0 flex-1">
            <div style={{ fontSize: 11, fontWeight: 500 }}>days</div>
            <div className="truncate" style={{ fontSize: 10, color: 'var(--muted)', marginTop: 1 }}>
              Ends {formatShort(addISO(today, draft.windowDays - 1))}
            </div>
          </div>
        </div>
      )}

      {draft.windowMode === 'dates' && (
        <div
          style={{
            marginTop: 10,
            background: 'var(--card)',
            border: '1px solid var(--hairline)',
            borderRadius: 16,
            padding: '11px 12px',
          }}
        >
          <div className="flex" style={{ gap: 8 }}>
            <DateField
              label="Starts"
              value={draft.startDate || today}
              onChange={(v) => {
                set('startDate', v)
                if (draft.endDate && draft.endDate < v) set('endDate', v)
              }}
            />
            <DateField
              label="Ends"
              value={draft.endDate || addISO(today, draft.windowDays - 1)}
              min={draft.startDate || today}
              onChange={(v) => set('endDate', v)}
            />
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 8 }}>
            {draft.windowDays} {draft.windowDays === 1 ? 'day' : 'days'} in the window.
          </div>
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <SectionLabel>Daily tasks</SectionLabel>
        <Reorder.Group
          axis="y"
          values={draft.tasks}
          onReorder={(next) => updateTasks(() => next)}
          className="flex flex-col"
          style={{ gap: 8, marginTop: 9, listStyle: 'none', padding: 0 }}
        >
          {draft.tasks.map((task) => (
            <DraftTaskCard
              key={task.id}
              task={task}
              reduced={!!reduced}
              onChange={(patch) => updateTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, ...patch } : t)))}
              onRemove={() => updateTasks((ts) => ts.filter((t) => t.id !== task.id))}
            />
          ))}
        </Reorder.Group>

        {draft.tasks.length < MAX_TASKS && (
          <div style={{ marginTop: 8 }}>
            <DashedButton
              onClick={() =>
                updateTasks((ts) =>
                  ts.length >= MAX_TASKS
                    ? ts
                    : [...ts, { id: `nt-${Date.now()}-${ts.length}`, title: '', days: [0, 1, 2, 3, 4, 5, 6], time: '07:00' }],
                )
              }
            >
              <Icon name="plus" size={15} />
              Add task
            </DashedButton>
          </div>
        )}

        {draft.tasks.length >= MAX_TASKS && (
          <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 10, lineHeight: 1.45 }}>
            Five tasks is the cap. More than that and a bad day takes the whole goal down with it.
          </p>
        )}

        {/* The CTA is disabled without a named task — say why rather than leaving a dead button. */}
        {!draft.tasks.some((t) => t.title.trim()) && (
          <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 10, lineHeight: 1.45 }}>
            {draft.tasks.length === 0
              ? 'Add at least one daily task. A goal with no daily work is a wish.'
              : 'Name at least one task before you can start. A goal with no daily work is a wish.'}
          </p>
        )}
      </div>

      {check && (
        <div style={{ marginTop: 16 }}>
          <InsightCard variant="tint" icon="sparkles" label="Reality check" body={check} />
        </div>
      )}
    </>
  )
}


/**
 * One task card in the wizard.
 *
 * Drag is bound to the grip alone (`dragListener={false}` + `dragControls`). With the whole card
 * draggable, a swipe on a phone reorders instead of scrolling, which strands you above the
 * footer button when the list is long.
 */
function DraftTaskCard({
  task,
  reduced,
  onChange,
  onRemove,
}: {
  task: DraftTask
  reduced: boolean
  onChange: (patch: Partial<DraftTask>) => void
  onRemove: () => void
}) {
  const controls = useDragControls()

  return (
    <Reorder.Item
      value={task}
      dragListener={false}
      dragControls={controls}
      className="bg-card"
      style={{ borderRadius: 16, border: '1px solid var(--hairline)', padding: 12 }}
    >
      <div className="flex items-start" style={{ gap: 9 }}>
        <button
          type="button"
          aria-label={`Reorder ${task.title.trim() || 'this task'}`}
          data-drag-handle
          onPointerDown={(e) => {
            if (reduced) return
            e.preventDefault()
            controls.start(e)
          }}
          className="shrink-0 cursor-grab"
          style={{ color: 'var(--muted-soft)', paddingTop: 2, touchAction: 'none' }}
        >
          <Icon name="grip" size={16} />
        </button>

        <div className="min-w-0 flex-1">
          <input
            value={task.title}
            placeholder="Run 3 miles"
            aria-label="Task title"
            onChange={(e) => onChange({ title: e.target.value })}
            className="w-full bg-transparent"
            style={{ fontSize: 12, fontWeight: 500 }}
          />
          <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 2 }}>
            {formatSchedule(task.days)} · {task.time ? formatTime(task.time) : 'any time'}
          </div>
          <div style={{ marginTop: 9 }}>
            <DayOfWeekPicker value={task.days} onChange={(days) => onChange({ days })} />
          </div>
          <div className="flex flex-wrap items-center" style={{ gap: 5, marginTop: 9 }}>
            {DAY_PARTS.map((p) => {
              const on = !!task.time && dayPart(task.time) === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange({ time: p.time })}
                  style={{
                    borderRadius: 999,
                    padding: '5px 10px',
                    fontSize: 10.5,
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
              aria-pressed={!task.time}
              onClick={() => onChange({ time: undefined })}
              style={{
                borderRadius: 999,
                padding: '5px 10px',
                fontSize: 10.5,
                fontWeight: !task.time ? 600 : 500,
                background: !task.time ? 'var(--ink)' : 'var(--paper)',
                color: !task.time ? '#fff' : 'var(--muted)',
                border: `1px solid ${!task.time ? 'var(--ink)' : 'var(--hairline)'}`,
              }}
            >
              Any time
            </button>
            {task.time && (
              <input
                type="time"
                aria-label={`Exact time for ${task.title.trim() || 'this task'}`}
                value={task.time}
                onChange={(e) => onChange({ time: e.target.value || undefined })}
                className="font-num"
                style={{
                  background: 'var(--paper)',
                  border: '1px solid var(--hairline)',
                  borderRadius: 999,
                  padding: '4px 10px',
                  fontSize: 10.5,
                  color: 'var(--ink)',
                }}
              />
            )}
          </div>
        </div>

        <button
          type="button"
          aria-label={`Remove ${task.title.trim() || 'this task'}`}
          onClick={onRemove}
          className="grid shrink-0 place-items-center"
          style={{ width: 24, height: 24, borderRadius: 8, color: 'var(--muted-soft)' }}
        >
          <Icon name="x" size={14} strokeWidth={2} />
        </button>
      </div>
    </Reorder.Item>
  )
}
