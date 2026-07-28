import type { ReactNode } from 'react'
import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { Toggle } from '../components/Toggle'
import { SectionLabel } from '../components/Primitives'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BottomSheet } from '../components/BottomSheet'
import { DashedButton } from '../components/Primitives'
import { OptionSheet, TrackEditorSheet } from '../components/Sheets'
import { SignUpSheet } from '../components/SignUpSheet'
import { useAuth } from '../store/useAuth'
import { useStore } from '../store/useStore'
import type { Track } from '../types'

export default function You() {
  const settings = useStore((s) => s.settings)
  const setSetting = useStore((s) => s.setSetting)
  const tracks = useStore((s) => s.tracks)
  const goals = useStore((s) => s.goals)
  const resetApp = useStore((s) => s.resetApp)
  const navigate = useNavigate()

  const [picker, setPicker] = useState<null | 'appearance' | 'units' | 'quiet'>(null)
  const [tracksOpen, setTracksOpen] = useState(false)
  const [trackEdit, setTrackEdit] = useState<{ editing: Track | null } | null>(null)
  const [signOutArmed, setSignOutArmed] = useState(false)
  const [signUpOpen, setSignUpOpen] = useState(false)

  const session = useAuth((a) => a.session)
  const username = useAuth((a) => a.username)
  const authSignOut = useAuth((a) => a.signOut)
  const accountEmail = session?.user.email ?? null
  const cloud = useStore((s) => s.cloud)
  const cloudError = useStore((s) => s.cloudError)
  const lastSyncedAt = useStore((s) => s.lastSyncedAt)

  const exportData = () => {
    const payload = { exportedAt: new Date().toISOString(), tracks, goals, settings }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `level-up-export-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 20000)
  }

  // Never claim more than is true: this reads straight off the sync engine.
  const syncLine = !session
    ? 'Saved on this phone'
    : cloud === 'syncing'
      ? 'Saving to your account…'
      : cloud === 'error'
        ? "Couldn't reach your account"
        : 'Saved to your account'
  const syncMeta = !session
    ? 'No account, so nothing leaves this device.'
    : cloud === 'error'
      ? (cloudError ?? 'It will try again on your next change.')
      : lastSyncedAt
        ? `Last saved ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
        : 'Signing in…'

  return (
    <div style={{ padding: 'max(18px, env(safe-area-inset-top)) 14px 0', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {session ? (
        <div className="flex items-center" style={{ gap: 11 }}>
          <span
            className="font-num grid place-items-center font-bold text-white"
            style={{ width: 44, height: 44, borderRadius: 16, background: 'var(--ember)', fontSize: 18 }}
          >
            {(username ?? accountEmail ?? '?').charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="truncate" style={{ fontSize: 14, fontWeight: 600 }}>
              {username ? `@${username}` : 'Finishing setup…'}
            </div>
            <div className="truncate" style={{ fontSize: 11, color: 'var(--muted)', marginTop: 1 }}>
              {accountEmail}
            </div>
          </div>
        </div>
      ) : (
        <section
          style={{ background: 'var(--ember-tint)', borderRadius: 20, padding: '15px 15px 16px' }}
        >
          <h2 className="font-num font-bold" style={{ fontSize: 16, letterSpacing: '-0.02em', color: 'var(--ember-text)' }}>
            You have no account yet
          </h2>
          <p style={{ fontSize: 11.5, lineHeight: 1.5, color: 'var(--ember-text)', marginTop: 5, opacity: 0.85 }}>
            Everything is saved on this phone only. Make an account and it follows you to any device.
          </p>
          <button
            type="button"
            onClick={() => setSignUpOpen(true)}
            className="w-full font-medium text-white"
            style={{ background: 'var(--ember)', borderRadius: 14, padding: '13px 16px', fontSize: 13, marginTop: 13 }}
          >
            Create an account or sign in
          </button>
        </section>
      )}

      {/* Sync sits at the top, not buried — it is the answer to "is my work safe". */}
      <section className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)' }}>
        <div className="flex items-center" style={{ gap: 11, padding: 14 }}>
          <span
            className="grid shrink-0 place-items-center"
            style={{
              width: 26,
              height: 26,
              borderRadius: 9,
              background: !session ? 'var(--paper)' : cloud === 'error' ? 'var(--danger-tint)' : '#E2F6EF',
              color: !session ? 'var(--muted)' : cloud === 'error' ? 'var(--danger-text)' : '#0F6E56',
            }}
          >
            <Icon name={!session ? 'wallet' : cloud === 'error' ? 'alert-triangle' : cloud === 'syncing' ? 'refresh' : 'cloud-check'} size={14} />
          </span>
          <div>
            <div style={{ fontSize: 12, fontWeight: 500 }}>{syncLine}</div>
            <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 1 }}>{syncMeta}</div>
          </div>
        </div>
        <div style={{ borderTop: '1px solid var(--hairline)' }} />
        <div className="flex items-center" style={{ gap: 9, padding: '11px 14px', color: 'var(--muted)' }}>
          <Icon name="refresh" size={13} />
          <span style={{ fontSize: 11 }}>
            {session ? 'Open it on any device and sign in.' : "Clearing this browser's data would erase it."}
          </span>
        </div>
      </section>

      <section>
        <SectionLabel>Reminders</SectionLabel>
        <div className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)', marginTop: 9 }}>
          <SettingRow
            title="Task reminders"
            hint="At each task's scheduled time"
            first
            right={
              <Toggle
                checked={settings.taskReminders}
                onChange={(v) => setSetting('taskReminders', v)}
                label="Task reminders"
              />
            }
          />
          <SettingRow
            title="Streak warning"
            hint="8:00 pm if anything's unfinished"
            right={
              <Toggle
                checked={settings.streakWarning}
                onChange={(v) => setSetting('streakWarning', v)}
                label="Streak warning"
              />
            }
          />
          <SettingRow
            title="Last call"
            hint="10:30 pm · final chance"
            right={<Toggle checked={settings.lastCall} onChange={(v) => setSetting('lastCall', v)} label="Last call" />}
          />
          <SettingRow title="Quiet hours" hint={settings.quietHours} right={<Chevron />} onClick={() => setPicker('quiet')} />
        </div>

        <div
          className="flex"
          style={{ background: 'var(--ember-tint)', color: 'var(--ember-text)', borderRadius: 20, padding: '13px 14px', gap: 10, marginTop: 10 }}
        >
          <Icon name="alert-triangle" size={15} className="mt-px shrink-0" />
          <p style={{ fontSize: 11.5, lineHeight: 1.5 }}>
            Streaks reset at midnight in your local time and can't be backfilled. Keep reminders on.
          </p>
        </div>
      </section>

      <section>
        <SectionLabel>General</SectionLabel>
        <div className="border bg-card" style={{ borderRadius: 20, borderColor: 'var(--hairline)', marginTop: 9 }}>
          <SettingRow title="Manage tracks" hint={`${tracks.length} tracks`} first right={<Chevron />} onClick={() => setTracksOpen(true)} />
          <SettingRow title="Appearance" right={<Value>{settings.appearance}</Value>} onClick={() => setPicker('appearance')} />
          <SettingRow title="Units" right={<Value>{settings.weightUnit}</Value>} onClick={() => setPicker('units')} />
          <SettingRow title="Export your data" hint="Downloads a JSON file" right={<Chevron />} onClick={exportData} />
          <SettingRow
            title="AI insights"
            hint="Only aggregates leave your device"
            right={<Value>{settings.aiInsights ? 'On' : 'Off'}</Value>}
            onClick={() => setSetting('aiInsights', !settings.aiInsights)}
          />
        </div>
      </section>

      {!session ? null : signOutArmed ? (
        <div className="flex" style={{ gap: 8, paddingBottom: 12 }}>
          <button
            type="button"
            onClick={() => setSignOutArmed(false)}
            className="flex-1 bg-card font-medium"
            style={{ border: '1px solid var(--hairline-strong)', borderRadius: 12, padding: 12, fontSize: 12 }}
          >
            Stay signed in
          </button>
          <button
            type="button"
            onClick={() => {
              void authSignOut()
              resetApp()
              navigate('/welcome')
            }}
            className="flex-1 font-medium"
            style={{
              background: 'var(--danger-tint)',
              color: 'var(--danger-text)',
              border: '1px solid var(--danger)',
              borderRadius: 12,
              padding: 12,
              fontSize: 12,
            }}
          >
            Sign out
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setSignOutArmed(true)}
          className="w-full"
          style={{ fontSize: 12, color: 'var(--muted)', padding: '4px 0 12px' }}
        >
          Sign out
        </button>
      )}

      <OptionSheet
        open={picker === 'appearance'}
        onClose={() => setPicker(null)}
        title="Appearance"
        value={settings.appearance}
        onPick={(v) => setSetting('appearance', v)}
        options={[
          { value: 'Light', label: 'Light' },
          { value: 'Dark', label: 'Dark', hint: 'Not built yet in this phase' },
          { value: 'System', label: 'Match my phone' },
        ]}
      />
      <OptionSheet
        open={picker === 'units'}
        onClose={() => setPicker(null)}
        title="Units"
        hint="Used for weight goals and money."
        value={settings.weightUnit}
        onPick={(v) => setSetting('weightUnit', v)}
        options={[
          { value: 'lbs, USD', label: 'Pounds and dollars' },
          { value: 'kg, USD', label: 'Kilograms and dollars' },
          { value: 'kg, EUR', label: 'Kilograms and euros' },
          { value: 'kg, GBP', label: 'Kilograms and pounds sterling' },
        ]}
      />
      <OptionSheet
        open={picker === 'quiet'}
        onClose={() => setPicker(null)}
        title="Quiet hours"
        hint="No reminders during this window."
        value={settings.quietHours}
        onPick={(v) => setSetting('quietHours', v)}
        options={[
          { value: 'Off', label: 'Off', hint: 'Reminders any time' },
          { value: '10:00 pm — 7:00 am', label: '10:00 pm — 7:00 am' },
          { value: '11:00 pm — 6:00 am', label: '11:00 pm — 6:00 am' },
          { value: '12:00 am — 8:00 am', label: '12:00 am — 8:00 am' },
        ]}
      />

      <SignUpSheet open={signUpOpen} onClose={() => setSignUpOpen(false)} onDone={() => setSignUpOpen(false)} />

      <ManageTracksSheet
        open={tracksOpen}
        onClose={() => setTracksOpen(false)}
        onEdit={(t) => {
          setTracksOpen(false)
          setTrackEdit({ editing: t })
        }}
      />
      <TrackEditorSheet
        open={!!trackEdit}
        onClose={() => setTrackEdit(null)}
        editing={trackEdit?.editing ?? null}
      />
    </div>
  )
}

function SettingRow({
  title,
  hint,
  right,
  first,
  onClick,
}: {
  title: string
  hint?: string
  right: ReactNode
  first?: boolean
  onClick?: () => void
}) {
  const inner = (
    <>
      <div className="flex-1">
        <div style={{ fontSize: 12, fontWeight: 500 }}>{title}</div>
        {hint && <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 1 }}>{hint}</div>}
      </div>
      {right}
    </>
  )
  const style: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 11,
    padding: '12px 14px',
    borderTop: first ? 'none' : '1px solid var(--hairline)',
    width: '100%',
    textAlign: 'left',
  }
  return onClick ? (
    <button type="button" onClick={onClick} aria-label={hint ? `${title} — ${hint}` : title} style={style}>
      {inner}
    </button>
  ) : (
    <div style={style}>{inner}</div>
  )
}

function Chevron({ name = 'chevron-right' }: { name?: IconName }) {
  return <Icon name={name} size={16} className="text-[color:var(--muted-soft)]" />
}

function Value({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-center" style={{ gap: 5, fontSize: 11, color: 'var(--muted)' }}>
      {children}
      <Icon name="chevron-right" size={14} className="text-[color:var(--muted-soft)]" />
    </span>
  )
}

/** The home for custom tracks. Shows what each one is carrying before you change it. */
function ManageTracksSheet({
  open,
  onClose,
  onEdit,
}: {
  open: boolean
  onClose: () => void
  onEdit: (track: Track | null) => void
}) {
  const tracks = useStore((s) => s.tracks)
  const goals = useStore((s) => s.goals)

  return (
    <BottomSheet open={open} onClose={onClose} label="Manage tracks">
      <div style={{ padding: '6px 15px 0' }}>
        <h2 className="font-num font-bold" style={{ fontSize: 17, letterSpacing: '-0.02em' }}>
          Manage tracks
        </h2>
        <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>
          Each track's colour follows every goal inside it.
        </p>

        <div className="border bg-card" style={{ borderRadius: 16, borderColor: 'var(--hairline)', marginTop: 13 }}>
          {tracks.map((t, i) => {
            const count = goals.filter((g) => g.trackId === t.id).length
            return (
              <button
                key={t.id}
                type="button"
                aria-label={`Edit ${t.name}`}
                onClick={() => onEdit(t)}
                className="flex w-full items-center text-left"
                style={{ gap: 10, padding: '11px 13px', borderTop: i === 0 ? 'none' : '1px solid var(--hairline)' }}
              >
                <span
                  className="grid shrink-0 place-items-center"
                  style={{ width: 26, height: 26, borderRadius: 9, background: t.tint, color: t.text }}
                >
                  <Icon name={t.icon as IconName} size={13} />
                </span>
                <span className="flex-1">
                  <span className="block" style={{ fontSize: 12, fontWeight: 500 }}>
                    {t.name}
                  </span>
                  <span className="block" style={{ fontSize: 10, color: 'var(--muted)', marginTop: 1 }}>
                    {count === 0 ? 'No goals yet' : `${count} ${count === 1 ? 'goal' : 'goals'}`}
                  </span>
                </span>
                <Icon name="chevron-right" size={15} className="text-[color:var(--muted-soft)]" />
              </button>
            )
          })}
        </div>

        <div style={{ marginTop: 10 }}>
          <DashedButton onClick={() => onEdit(null)}>
            <Icon name="plus" size={15} />
            New track
          </DashedButton>
        </div>
      </div>
    </BottomSheet>
  )
}
