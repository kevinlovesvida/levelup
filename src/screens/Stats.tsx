import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { HeroHeader } from '../components/HeroHeader'
import { Icon } from '../components/Icon'
import { InsightCard } from '../components/InsightCard'
import { TrackBalanceBars, YearHeatmap } from '../components/Charts'
import { SectionTitle, EmptyState } from '../components/Primitives'
import { useData } from '../store/useStore'
import { consistency, heatmapCells, trackBalance, trackOf, weeklyRead } from '../lib/derive'
import { formatMedium } from '../lib/date'

export default function Stats() {
  const d = useData()
  const [range, setRange] = useState<365 | 90>(365)

  const rate = useMemo(() => consistency(d, d.today, range), [d, range])
  const cells = useMemo(() => heatmapCells(d, d.today, 364), [d])
  const balance = useMemo(() => trackBalance(d, d.today, range), [d, range])
  const read = useMemo(() => weeklyRead(d, d.today), [d])
  const finished = d.goals.filter((g) => g.status === 'finished')

  if (!d.goals.length) {
    return (
      <>
        <HeroHeader variant="ink">
          <h1 className="font-num font-bold" style={{ fontSize: 19, letterSpacing: '-0.02em' }}>
            Your run
          </h1>
        </HeroHeader>
        <div style={{ padding: '14px 14px 0' }}>
          <EmptyState
            icon="chart"
            title="Nothing to measure yet"
            body="Stats fill in once you have a few days of history. Come back after a week."
          />
        </div>
      </>
    )
  }

  return (
    <>
      <HeroHeader variant="ink">
        <div className="flex items-center justify-between">
          <h1 className="font-num font-bold" style={{ fontSize: 19, letterSpacing: '-0.02em' }}>
            Your run
          </h1>
          <div className="flex" style={{ gap: 4 }}>
            {([365, 90] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={range === r}
                onClick={() => setRange(r)}
                className="font-num"
                style={{
                  borderRadius: 999,
                  padding: '5px 11px',
                  fontSize: 10,
                  fontWeight: range === r ? 600 : 500,
                  background: range === r ? '#fff' : 'rgba(255,255,255,0.12)',
                  color: range === r ? 'var(--ink)' : 'rgba(255,255,255,0.7)',
                }}
              >
                {r === 365 ? 'Year' : '90d'}
              </button>
            ))}
          </div>
        </div>

        <div className="font-num font-bold" style={{ fontSize: 42, letterSpacing: '-0.04em', marginTop: 16, lineHeight: 1 }}>
          {rate.percent}
          <span style={{ fontSize: 20, fontWeight: 500, marginLeft: 2 }}>%</span>
          <span className="font-sans" style={{ fontSize: 11, fontWeight: 400, marginLeft: 8, opacity: 0.85, letterSpacing: 'normal' }}>
            consistency
          </span>
        </div>
        <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 6 }}>
          {rate.completed.toLocaleString('en-US')} of {rate.scheduled.toLocaleString('en-US')} tasks cleared
        </div>
      </HeroHeader>

      <div style={{ padding: '14px 14px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <section className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)', padding: 14 }}>
          <SectionTitle>The year</SectionTitle>
          <div style={{ marginTop: 12 }}>
            <YearHeatmap cells={cells} />
          </div>
        </section>

        {/* PHASE 5: server-side weekly insight, cached by input hash. Local arithmetic until then. */}
        <InsightCard variant="dark" label="This week's read" body={read} meta="Updated this morning" />

        <section className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)', padding: 14 }}>
          <SectionTitle right={range === 365 ? 'This year' : 'Last 90 days'}>Track balance</SectionTitle>
          <div style={{ marginTop: 12 }}>
            <TrackBalanceBars rows={balance} />
          </div>
        </section>

        {finished.length > 0 && (
          <section>
            <SectionTitle>Finished</SectionTitle>
            <div className="grid grid-cols-2" style={{ gap: 8, marginTop: 10 }}>
              {finished.map((g) => {
                const track = trackOf(d, g)
                return (
                  <Link
                    key={g.id}
                    to={`/goals/${g.id}`}
                    className="border bg-card"
                    style={{ borderRadius: 16, borderColor: 'var(--hairline)', padding: 12 }}
                  >
                    <span
                      className="grid place-items-center text-white"
                      style={{ width: 20, height: 20, borderRadius: 7, background: track.base }}
                    >
                      <Icon name="check" size={12} strokeWidth={2.6} />
                    </span>
                    <div style={{ fontSize: 12, fontWeight: 600, marginTop: 9 }}>{g.title}</div>
                    <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 2 }}>
                      {g.finishedOn ? formatMedium(g.finishedOn) : ''}
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        )}
      </div>
    </>
  )
}
