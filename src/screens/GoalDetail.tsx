import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { HeroHeader } from '../components/HeroHeader'
import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { ProgressRing } from '../components/ProgressRing'
import { InsightCard } from '../components/InsightCard'
import { StatTile } from '../components/StatTile'
import { BottomSheet } from '../components/BottomSheet'
import { DeleteGoalSheet } from '../components/DeleteGoalSheet'
import { GoalEditorSheet, TaskEditorSheet } from '../components/Sheets'
import { DashedButton, SectionLabel } from '../components/Primitives'
import { ChartLegend, ChecklistChart, ConsistencyCalendar, DurationChart, NumericChart } from '../components/Charts'
import { chartSpan } from '../components/Charts'
import type { ChartRange, Span } from '../components/Charts'
import { useData, useStore } from '../store/useStore'
import {
  dayOfWindow,
  entryFor,
  formatValue,
  goalBestStreak,
  goalInsight,
  goalOf,
  goalProgress,
  goalRate,
  goalStreak,
  trackOf,
} from '../lib/derive'
import { addISO, dowOf, formatSchedule, formatTime } from '../lib/date'
import type { Task } from '../types'

export default function GoalDetail() {
  const { id = '' } = useParams()
  const d = useData()
  const navigate = useNavigate()
  const toggleChecklistItem = useStore((s) => s.toggleChecklistItem)
  const addChecklistItem = useStore((s) => s.addChecklistItem)
  const removeChecklistItem = useStore((s) => s.removeChecklistItem)
  const [range, setRange] = useState<ChartRange>('week')
  const [custom, setCustom] = useState<Span | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [taskSheet, setTaskSheet] = useState<{ editing: Task | null } | null>(null)
  const [newStep, setNewStep] = useState('')

  const goal = goalOf(d, id)
  if (!goal) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)', fontSize: 12 }}>
        That goal no longer exists.
      </div>
    )
  }

  const track = trackOf(d, goal)
  const progress = goalProgress(d, goal)
  const streak = goalStreak(d, goal, d.today)
  const best = goalBestStreak(d, goal)
  const rate = goalRate(d, goal, d.today)
  const day = dayOfWindow(goal, d.today)
  const goalTasks = d.tasks.filter((t) => t.goalId === goal.id)
  const span = chartSpan(goal, d.today, range, custom ?? undefined)

  return (
    <>
      <HeroHeader variant="track" trackColor={track.base}>
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Back" onClick={() => navigate(-1)}>
            <Icon name="arrow-left" size={20} />
          </button>
          <span
            style={{ background: 'rgba(255,255,255,0.2)', borderRadius: 999, padding: '4px 11px', fontSize: 10, fontWeight: 500 }}
          >
            {track.name}
          </span>
          <button type="button" aria-label="Goal options" onClick={() => setMenuOpen(true)}>
            <Icon name="more" size={20} />
          </button>
        </div>

        <h1 className="font-num font-bold" style={{ fontSize: 20, letterSpacing: '-0.02em', marginTop: 16 }}>
          {goal.title}
        </h1>

        <div className="flex items-end justify-between" style={{ marginTop: 14 }}>
          <div>
            <div className="font-num font-bold" style={{ fontSize: 38, letterSpacing: '-0.04em', lineHeight: 1 }}>
              {formatValue(progress.current, goal.unit)}
              {goal.unit && goal.unit !== 'USD' && (
                <span style={{ fontSize: 15, fontWeight: 500, marginLeft: 5, opacity: 0.8 }}>{goal.unit}</span>
              )}
            </div>
            <div style={{ fontSize: 11, marginTop: 6, color: 'rgba(255,255,255,0.85)' }}>{progress.subline}</div>
          </div>
          <ProgressRing
            size={58}
            percent={progress.percent}
            color="#fff"
            trackColor="rgba(255,255,255,0.3)"
            label={`${Math.round(progress.percent)}%`}
            labelColor="#fff"
            labelSize={13}
          />
        </div>
      </HeroHeader>

      <div style={{ padding: '14px 14px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {goal.why && (
          <p style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--muted)' }}>“{goal.why}”</p>
        )}

        <section className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)', padding: 14 }}>
          <div className="flex items-center justify-between">
            <h2 className="font-num font-bold" style={{ fontSize: 16, letterSpacing: '-0.02em' }}>
              Progress
            </h2>
            <div className="flex" style={{ gap: 4 }}>
              {(['week', 'month', 'custom'] as ChartRange[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={range === r}
                  onClick={() => setRange(r)}
                  style={{
                    borderRadius: 999,
                    padding: '4px 11px',
                    fontSize: 10.5,
                    fontWeight: range === r ? 600 : 500,
                    background: range === r ? 'var(--ink)' : 'var(--paper)',
                    color: range === r ? '#fff' : 'var(--muted)',
                    transition: 'all 200ms ease-out',
                  }}
                >
                  {r === 'custom' ? 'Custom' : r === 'week' ? 'Week' : 'Month'}
                </button>
              ))}
            </div>
          </div>

          {range === 'custom' && (
            <div className="flex" style={{ gap: 8, marginTop: 12 }}>
              <RangeDate
                label="From"
                value={span.from}
                max={span.to}
                onChange={(v) => setCustom({ from: v, to: span.to })}
              />
              <RangeDate
                label="To"
                value={span.to}
                min={span.from}
                onChange={(v) => setCustom({ from: span.from, to: v })}
              />
            </div>
          )}

          <div style={{ marginTop: 12 }}>
            {goal.metricType === 'numeric' && <NumericChart goal={goal} d={d} track={track} span={span} />}
            {goal.metricType === 'habit' && <ConsistencyCalendar goal={goal} d={d} track={track} span={span} />}
            {goal.metricType === 'checklist' && <ChecklistChart goal={goal} track={track} span={span} />}
            {goal.metricType === 'duration' && <DurationChart goal={goal} d={d} track={track} span={span} />}
          </div>

          {goal.metricType === 'numeric' && <ChartLegend track={track} />}
        </section>

        {/* PHASE 5: replaced by the cached AI read; this arithmetic stays as the offline fallback. */}
        <InsightCard
          variant="tint"
          icon={
            goal.metricType === 'numeric'
              ? goal.direction === 'down'
                ? 'trending-down'
                : 'trending-up'
              : goal.metricType === 'habit'
                ? 'flame'
                : 'sparkles'
          }
          tint={goal.metricType === 'numeric' ? 'var(--ember-tint)' : track.tint}
          text={goal.metricType === 'numeric' ? 'var(--ember-text)' : track.text}
          body={goalInsight(d, goal, d.today)}
        />

        <div className="flex" style={{ gap: 8 }}>
          <StatTile label="Streak" value={`${streak}`} />
          <StatTile label="Best" value={`${best}`} />
          {goal.metricType === 'habit' || goal.metricType === 'duration' ? (
            <StatTile label="Rate" value={`${rate.percent}%`} />
          ) : (
            <StatTile label="Day" value={`${day}/${goal.windowDays}`} />
          )}
        </div>

        {goal.metricType === 'checklist' && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <SectionLabel>Steps</SectionLabel>
            <div className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)' }}>
              {(goal.checklistItems ?? []).map((item, i) => (
                <div
                  key={item.id}
                  className="flex items-center"
                  style={{
                    gap: 10,
                    padding: '11px 13px',
                    borderTop: i === 0 ? 'none' : '1px solid var(--hairline)',
                    opacity: item.doneAt ? 0.62 : 1,
                  }}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={!!item.doneAt}
                    aria-label={item.title}
                    onClick={() => toggleChecklistItem(goal.id, item.id)}
                    className="grid shrink-0 place-items-center"
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 8,
                      background: item.doneAt ? track.base : 'transparent',
                      border: item.doneAt ? `1.5px solid ${track.base}` : '1.5px solid var(--hairline-strong)',
                      color: '#fff',
                    }}
                  >
                    {item.doneAt && <Icon name="check" size={12} strokeWidth={2.6} />}
                  </button>
                  <span
                    className="flex-1"
                    style={{ fontSize: 12, fontWeight: 500, textDecoration: item.doneAt ? 'line-through' : 'none' }}
                  >
                    {item.title}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${item.title}`}
                    onClick={() => removeChecklistItem(goal.id, item.id)}
                    className="grid shrink-0 place-items-center"
                    style={{ width: 22, height: 22, borderRadius: 7, color: 'var(--muted-soft)' }}
                  >
                    <Icon name="x" size={13} strokeWidth={2} />
                  </button>
                </div>
              ))}
              <form
                className="flex items-center"
                style={{
                  gap: 10,
                  padding: '9px 13px',
                  borderTop: (goal.checklistItems ?? []).length ? '1px solid var(--hairline)' : 'none',
                }}
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!newStep.trim()) return
                  addChecklistItem(goal.id, newStep.trim())
                  setNewStep('')
                }}
              >
                <span
                  className="grid shrink-0 place-items-center"
                  style={{ width: 20, height: 20, borderRadius: 8, border: '1.5px dashed var(--hairline-strong)' }}
                />
                <input
                  value={newStep}
                  onChange={(e) => setNewStep(e.target.value)}
                  placeholder="Add a step"
                  aria-label="Add a step"
                  className="flex-1 bg-transparent"
                  style={{ fontSize: 12, fontWeight: 500 }}
                />
                {newStep.trim() && (
                  <button
                    type="submit"
                    aria-label="Add this step"
                    className="grid shrink-0 place-items-center text-white"
                    style={{ width: 22, height: 22, borderRadius: 7, background: track.base }}
                  >
                    <Icon name="plus" size={13} strokeWidth={2.4} />
                  </button>
                )}
              </form>
            </div>
          </section>
        )}

        <section style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <SectionLabel>Tasks</SectionLabel>
          {goalTasks.map((t) => {
            let done = 0
            let scheduled = 0
            for (let c = goal.windowStart; c <= d.today; c = addISO(c, 1)) {
              if (!t.scheduleDays.includes(dowOf(c))) continue
              scheduled++
              if (entryFor(d, t.id, c)) done++
            }
            const time = formatTime(t.timeOfDay)
            return (
              <button
                key={t.id}
                type="button"
                aria-label={`Edit ${t.title}`}
                onClick={() => setTaskSheet({ editing: t })}
                className="flex items-center border bg-card text-left"
                style={{ borderRadius: 16, borderColor: 'var(--hairline)', padding: 11, gap: 9 }}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate" style={{ fontSize: 12, fontWeight: 500 }}>
                    {t.title}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 2 }}>
                    {formatSchedule(t.scheduleDays)}
                    {time ? ` · ${time}` : ''}
                  </div>
                </div>
                <span className="font-num shrink-0 font-bold" style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {done}/{scheduled}
                </span>
                <Icon name="chevron-right" size={15} className="shrink-0 text-[color:var(--muted-soft)]" />
              </button>
            )
          })}
          <DashedButton onClick={() => setTaskSheet({ editing: null })}>
            <Icon name="plus" size={15} />
            Add task
          </DashedButton>
        </section>
      </div>

      <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} label="Goal options">
        <div style={{ padding: '6px 15px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em', marginBottom: 6 }}>
            {goal.title}
          </h2>
          <SheetAction
            icon="sparkles"
            label="End-of-window review"
            hint={`Day ${day} of ${goal.windowDays}`}
            onClick={() => {
              setMenuOpen(false)
              navigate(`/goals/${goal.id}/review`)
            }}
          />
          <SheetAction
            icon="pencil"
            label="Edit goal"
            hint="Title, why, track, window, target"
            onClick={() => {
              setMenuOpen(false)
              setEditOpen(true)
            }}
          />
          <SheetAction
            icon="trash"
            danger
            label="Delete goal"
            hint="Asks you a few things first"
            onClick={() => {
              setMenuOpen(false)
              setDeleteOpen(true)
            }}
          />
        </div>
      </BottomSheet>

      <DeleteGoalSheet goalId={goal.id} open={deleteOpen} onClose={() => setDeleteOpen(false)} />
      <GoalEditorSheet open={editOpen} onClose={() => setEditOpen(false)} goal={goal} />
      <TaskEditorSheet
        open={!!taskSheet}
        onClose={() => setTaskSheet(null)}
        goalId={goal.id}
        editing={taskSheet?.editing ?? null}
      />
    </>
  )
}

function SheetAction({
  icon,
  label,
  hint,
  onClick,
  danger,
}: {
  icon: IconName
  label: string
  hint: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center border bg-card text-left"
      style={{ borderRadius: 16, borderColor: 'var(--hairline)', padding: '12px 13px', gap: 11 }}
    >
      <span
        className="grid place-items-center"
        style={{
          width: 26,
          height: 26,
          borderRadius: 9,
          background: danger ? 'var(--danger-tint)' : 'var(--ember-tint)',
          color: danger ? 'var(--danger-text)' : 'var(--ember-text)',
        }}
      >
        <Icon name={icon} size={14} />
      </span>
      <span className="flex-1">
        <span className="block" style={{ fontSize: 12, fontWeight: 500, color: danger ? 'var(--danger-text)' : 'var(--ink)' }}>
          {label}
        </span>
        <span className="block" style={{ fontSize: 10, color: 'var(--muted)', marginTop: 1 }}>
          {hint}
        </span>
      </span>
      <Icon name="chevron-right" size={16} className="text-[color:var(--muted-soft)]" />
    </button>
  )
}


/** Compact date field for the Custom chart range. */
function RangeDate({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: string
  min?: string
  max?: string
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
        max={max}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="font-num w-full"
        style={{
          background: 'var(--paper)',
          border: '1px solid var(--hairline)',
          borderRadius: 10,
          padding: '7px 9px',
          fontSize: 11,
          color: 'var(--ink)',
        }}
      />
    </label>
  )
}
