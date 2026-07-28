import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { HERO_GRADIENT } from '../components/HeroHeader'
import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { PrimaryButton } from '../components/Primitives'
import { TrackEditorSheet } from '../components/Sheets'
import { SignUpSheet } from '../components/SignUpSheet'
import { useStore } from '../store/useStore'

export default function Welcome() {
  const tracks = useStore((s) => s.tracks)
  const setOnboarded = useStore((s) => s.setOnboarded)
  const [picked, setPicked] = useState<string | null>(null)
  const [trackOpen, setTrackOpen] = useState(false)
  const [signInOpen, setSignInOpen] = useState(false)
  const navigate = useNavigate()


  return (
    <div className="min-h-dvh bg-paper">
      <div className="mx-auto w-full md:max-w-[480px]">
        <header
          className="text-white"
          style={{
            background: HERO_GRADIENT,
            borderRadius: '0 0 26px 26px',
            padding: '46px 20px 30px',
            paddingTop: 'max(46px, calc(env(safe-area-inset-top) + 30px))',
          }}
        >
          <div
            className="font-num font-bold"
            style={{ fontSize: 13, letterSpacing: '0.14em' }}
          >
            LEVEL UP
          </div>
          <h1
            className="font-num font-bold"
            style={{ fontSize: 24, lineHeight: 1.2, letterSpacing: '-0.03em', marginTop: 18 }}
          >
            One big thing.
            <br />
            Thirty small ones.
          </h1>
          <p style={{ fontSize: 12, lineHeight: 1.5, marginTop: 12, color: 'rgba(255,255,255,0.86)' }}>
            Every goal you've ever quit was missing the middle. This is the middle.
          </p>
        </header>

        <div style={{ padding: '22px 14px 32px' }}>
          <h2 className="font-num font-bold" style={{ fontSize: 16, letterSpacing: '-0.02em' }}>
            What matters right now?
          </h2>
          <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
            Pick the one you want to start with. You can add others later.
          </p>

          <div className="grid grid-cols-2" role="radiogroup" aria-label="Track" style={{ gap: 8, marginTop: 14 }}>
            {tracks.map((t) => {
              const on = picked === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={t.name}
                  onClick={() => setPicked(t.id)}
                  className="flex flex-col items-start border text-left"
                  style={{
                    borderRadius: 16,
                    borderColor: on ? t.base : 'var(--hairline)',
                    background: on ? t.base : 'var(--card)',
                    color: on ? '#fff' : 'var(--ink)',
                    padding: '13px 13px 14px',
                    transition: 'all 200ms ease-out',
                  }}
                >
                  <span
                    className="grid place-items-center"
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 10,
                      background: on ? 'rgba(255,255,255,0.22)' : t.tint,
                      color: on ? '#fff' : t.base,
                    }}
                  >
                    <Icon name={t.icon as IconName} size={16} />
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 600, marginTop: 10 }}>{t.name}</span>
                  <span
                    style={{ fontSize: 10, marginTop: 2, color: on ? 'rgba(255,255,255,0.8)' : 'var(--muted)' }}
                  >
                    {DESCRIPTIONS[t.id] ?? 'Your own thing'}
                  </span>
                </button>
              )
            })}

            <button
              type="button"
              className="flex flex-col items-start text-left"
              onClick={() => setTrackOpen(true)}
              style={{
                border: '1px dashed var(--hairline-strong)',
                borderRadius: 16,
                padding: '13px 13px 14px',
                color: 'var(--muted)',
              }}
            >
              <span
                className="grid place-items-center"
                style={{ width: 30, height: 30, borderRadius: 10, background: 'var(--paper)', color: 'var(--muted-soft)' }}
              >
                <Icon name="plus" size={16} />
              </span>
              <span style={{ fontSize: 13, fontWeight: 600, marginTop: 10, color: 'var(--ink)' }}>Your own</span>
              <span style={{ fontSize: 10, marginTop: 2 }}>Name it yourself</span>
            </button>
          </div>

          <div style={{ marginTop: 22 }}>
            <PrimaryButton
              disabled={!picked}
              onClick={() => {
                setOnboarded(true)
                // Carried into the wizard so step 1 opens with this track already chosen.
                navigate('/goals/new', { state: { trackId: picked } })
              }}
            >
              Create my first goal
            </PrimaryButton>
            {!picked && (
              <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 9, textAlign: 'center' }}>
                Pick one above to get started.
              </p>
            )}
          </div>

          <div className="text-center" style={{ marginTop: 14 }}>
            <button
              type="button"
              onClick={() => setSignInOpen(true)}
              style={{ fontSize: 12, color: 'var(--muted)' }}
            >
              I already have an account
            </button>
          </div>
        </div>
      </div>

      <SignUpSheet
        open={signInOpen}
        mode="signin"
        onClose={() => setSignInOpen(false)}
        onDone={() => {
          setSignInOpen(false)
          setOnboarded(true)
          // Their goals arrive from the account, so land them on Today rather than the wizard.
          navigate('/')
        }}
      />

      <TrackEditorSheet
        open={trackOpen}
        onClose={() => setTrackOpen(false)}
        editing={null}
        onCreated={(t) => setPicked(t.id)}
      />
    </div>
  )
}

const DESCRIPTIONS: Record<string, string> = {
  body: 'Weight, training, sleep',
  mind: 'Focus, reading, calm',
  wealth: 'Saving, earning, debt',
  spirit: 'Practice, stillness',
  craft: 'Skills, side projects',
  bonds: 'People you owe time',
}
