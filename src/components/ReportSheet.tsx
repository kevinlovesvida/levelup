import { useEffect, useMemo, useState } from 'react'
import { BottomSheet } from './BottomSheet'
import { Icon } from './Icon'
import { useBudgetData } from '../store/useStore'
import { formatMoney } from '../lib/budget'
import { buildReport, presetRange, rangeLabel, RANGE_PRESETS, reportFilename } from '../lib/report'
import type { RangePreset } from '../lib/report'

type Status = { kind: 'idle' } | { kind: 'working' } | { kind: 'done'; how: string } | { kind: 'error'; message: string }

export function ReportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const b = useBudgetData()
  const [preset, setPreset] = useState<RangePreset>('month')
  const [custom, setCustom] = useState(() => presetRange('custom', b.today))
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  const range = preset === 'custom' ? custom : presetRange(preset, b.today)
  const invalid = range.from > range.to

  const report = useMemo(
    () => (invalid ? null : buildReport(b, range.from, range.to)),
    [b, range.from, range.to, invalid],
  )

  useEffect(() => {
    if (open) setStatus({ kind: 'idle' })
  }, [open])

  const create = async () => {
    if (!report) return
    setStatus({ kind: 'working' })
    try {
      const { generateBudgetPdf, deliverPdf } = await import('../lib/pdf')
      const label = RANGE_PRESETS.find((p) => p.id === preset)?.label ?? 'Custom'
      const blob = await generateBudgetPdf(report, preset === 'custom' ? 'Custom range' : label)
      const how = await deliverPdf(blob, reportFilename(range.from, range.to), 'Level Up budget report')
      setStatus(
        how === 'cancelled'
          ? { kind: 'idle' }
          : {
              kind: 'done',
              how: how === 'shared' ? 'Sent to your share sheet.' : 'Saved to your downloads.',
            },
      )
    } catch (err) {
      setStatus({ kind: 'error', message: (err as Error)?.message ?? 'Could not build the PDF.' })
    }
  }

  return (
    <BottomSheet open={open} onClose={onClose} label="Budget report">
      <div style={{ padding: '6px 15px 0' }}>
        <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em' }}>
          Budget report
        </h2>
        <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>
          A PDF you can save or send. Built on this device — nothing is uploaded.
        </p>

        <div className="flex flex-wrap" style={{ gap: 6, marginTop: 13 }}>
          {RANGE_PRESETS.map((p) => {
            const on = p.id === preset
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => setPreset(p.id)}
                style={{
                  borderRadius: 999,
                  padding: '7px 14px',
                  fontSize: 11,
                  fontWeight: on ? 600 : 500,
                  background: on ? 'var(--ink)' : 'var(--paper)',
                  color: on ? '#fff' : 'var(--muted)',
                  border: `1px solid ${on ? 'var(--ink)' : 'var(--hairline)'}`,
                  transition: 'all 200ms ease-out',
                }}
              >
                {p.label}
              </button>
            )
          })}
        </div>

        {preset === 'custom' && (
          <div className="flex" style={{ gap: 8, marginTop: 11 }}>
            <DateField
              label="From"
              value={custom.from}
              max={b.today}
              onChange={(from) => setCustom((c) => ({ ...c, from }))}
            />
            <DateField
              label="To"
              value={custom.to}
              max={b.today}
              onChange={(to) => setCustom((c) => ({ ...c, to }))}
            />
          </div>
        )}

        {invalid ? (
          <p style={{ fontSize: 11, color: 'var(--danger-text)', marginTop: 13 }}>
            The start date is after the end date.
          </p>
        ) : (
          report && (
            <div
              style={{ background: 'var(--paper)', borderRadius: 16, padding: '12px 13px', marginTop: 13 }}
            >
              <div className="flex items-baseline justify-between">
                <span className="font-num font-bold" style={{ fontSize: 12, letterSpacing: '-0.01em' }}>
                  {rangeLabel(range.from, range.to)}
                </span>
                <span style={{ fontSize: 10, color: 'var(--muted)' }}>{report.days} days</span>
              </div>
              <div className="flex" style={{ gap: 14, marginTop: 9 }}>
                <Stat label="In" value={formatMoney(report.incomeTotal)} color="#0F6E56" />
                <Stat label="Out" value={formatMoney(report.totalOut)} />
                <Stat
                  label={report.net >= 0 ? 'Left' : 'Short'}
                  value={formatMoney(Math.abs(report.net))}
                  color={report.net >= 0 ? undefined : 'var(--danger-text)'}
                />
              </div>
              <p style={{ fontSize: 10, color: 'var(--muted)', marginTop: 10, lineHeight: 1.45 }}>
                Includes the spending split, {report.envelopes.length} spending limits,{' '}
                {report.bills.length + report.savings.length} bills and{' '}
                {report.income.filter((r) => r.occurrences > 0).length} income sources.
              </p>
            </div>
          )
        )}

        {status.kind === 'done' && (
          <p
            className="flex items-center"
            style={{ gap: 6, fontSize: 11, color: '#0F6E56', marginTop: 11 }}
          >
            <Icon name="check" size={13} strokeWidth={2.4} />
            {status.how}
          </p>
        )}
        {status.kind === 'error' && (
          <p style={{ fontSize: 11, color: 'var(--danger-text)', marginTop: 11 }}>{status.message}</p>
        )}

        <button
          type="button"
          disabled={invalid || status.kind === 'working'}
          onClick={create}
          className="flex w-full items-center justify-center font-medium text-white"
          style={{
            gap: 7,
            background: 'var(--ember)',
            borderRadius: 14,
            padding: '14px 16px',
            fontSize: 13,
            marginTop: 14,
            opacity: invalid || status.kind === 'working' ? 0.45 : 1,
          }}
        >
          {status.kind === 'working' ? 'Building PDF…' : status.kind === 'done' ? 'Create another' : 'Create PDF'}
        </button>

        <p style={{ fontSize: 10, color: 'var(--muted-soft)', marginTop: 9, lineHeight: 1.45, textAlign: 'center' }}>
          On a phone this opens the share sheet, where Save to Files and Save to Drive live.
        </p>
      </div>
    </BottomSheet>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <span>
      <span className="block" style={{ fontSize: 9, color: 'var(--muted)' }}>
        {label}
      </span>
      <span
        className="font-num block font-bold"
        style={{ fontSize: 14, letterSpacing: '-0.02em', color: color ?? 'var(--ink)', marginTop: 1 }}
      >
        {value}
      </span>
    </span>
  )
}

function DateField({
  label,
  value,
  max,
  onChange,
}: {
  label: string
  value: string
  max: string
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
        max={max}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="font-num w-full"
        style={{
          background: 'var(--paper)',
          border: '1px solid var(--hairline)',
          borderRadius: 12,
          padding: '10px 11px',
          fontSize: 12,
          color: 'var(--ink)',
        }}
      />
    </label>
  )
}
