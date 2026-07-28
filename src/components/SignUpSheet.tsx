import { useEffect, useState } from 'react'
import { BottomSheet } from './BottomSheet'
import { Icon } from './Icon'
import { SectionLabel } from './Primitives'
import { useAuth } from '../store/useAuth'
import { isConfigured, usernameProblem } from '../lib/supabase'

const MIN_PASSWORD = 8

const field: React.CSSProperties = {
  width: '100%',
  background: 'var(--paper)',
  border: '1px solid var(--hairline)',
  borderRadius: 12,
  padding: '12px 13px',
  fontSize: 14,
  color: 'var(--ink)',
}

const primary: React.CSSProperties = {
  background: 'var(--ember)',
  borderRadius: 14,
  padding: '14px 16px',
  fontSize: 13,
  marginTop: 16,
}

/**
 * Email and password, plus a username step for new accounts.
 *
 * `mode` only decides which side of the toggle opens first. The toggle is always visible, because
 * whichever one someone lands on, a fair number of them wanted the other.
 */
export function SignUpSheet({
  open,
  onClose,
  onDone,
  pendingLabel,
  mode = 'signup',
}: {
  open: boolean
  onClose: () => void
  onDone: () => void
  pendingLabel?: string
  mode?: 'signup' | 'signin'
}) {
  const { step, busy, error, email, signUp, signIn, sendReset, claimUsername, reset, setEmail } = useAuth()
  const session = useAuth((s) => s.session)
  const resumeFromSession = useAuth((s) => s.resumeFromSession)
  const confirmKind = useAuth((s) => s.confirmKind)
  const suggestSignIn = useAuth((s) => s.suggestSignIn)
  const updatePassword = useAuth((s) => s.updatePassword)
  const signOut = useAuth((s) => s.signOut)
  const beginForgot = useAuth((s) => s.beginForgot)

  const [tab, setTab] = useState<'signup' | 'signin'>(mode)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [username, setUsername] = useState('')

  useEffect(() => {
    if (!open) return
    // Some states are mid-flow and must survive the sheet opening on top of them: a half-finished
    // account still needs its username, a reset still needs its new password, and a dead link has
    // a message to deliver. Clearing here would throw all three away the instant they appear.
    const current = useAuth.getState().step
    if (current === 'naming' || current === 'recovering' || current === 'forgot') return
    setTab(mode)
    setPassword('')
    setShowPassword(false)
    setUsername('')
    reset()
  }, [open, mode, reset])

  // Tried to create an account that already exists — put them on the side they actually need.
  useEffect(() => {
    if (suggestSignIn) setTab('signin')
  }, [suggestSignIn])

  useEffect(() => {
    if (open && step === 'done') onDone()
  }, [open, step, onDone])

  useEffect(() => {
    if (open && session && step === 'idle') void resumeFromSession()
  }, [open, session, step, resumeFromSession])

  const nameProblem = username ? usernameProblem(username.trim().toLowerCase()) : null
  const emailOk = /\S+@\S+\.\S+/.test(email)
  const passwordOk = password.length >= MIN_PASSWORD
  const canSubmit = emailOk && passwordOk && !busy && isConfigured

  // --- name yourself -----------------------------------------------------------
  if (step === 'naming') {
    return (
      <BottomSheet open={open} onClose={onClose} label="Pick a username">
        <div style={{ padding: '6px 15px 0' }}>
          <h2 className="font-num font-bold" style={{ fontSize: 18, letterSpacing: '-0.02em' }}>
            Pick a username
          </h2>
          <p style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4, lineHeight: 1.45 }}>
            This is how you show up to anyone you share progress with. It has to be unique.
          </p>

          <div style={{ marginTop: 14 }}>
            <SectionLabel>Username</SectionLabel>
            <div className="flex items-center" style={{ ...field, marginTop: 8, gap: 2, padding: '10px 13px' }}>
              <span className="font-num" style={{ fontSize: 14, color: 'var(--muted-soft)' }}>
                @
              </span>
              <input
                aria-label="Username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="kevin"
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/[^A-Za-z0-9_]/g, '').toLowerCase())}
                className="font-num w-full bg-transparent"
                style={{ fontSize: 14 }}
              />
            </div>
            <p style={{ fontSize: 10.5, color: nameProblem ? 'var(--danger-text)' : 'var(--muted)', marginTop: 6 }}>
              {nameProblem ?? '3–20 characters. Lowercase letters, numbers and underscores.'}
            </p>
          </div>

          {error && <Problem>{error}</Problem>}

          <button
            type="button"
            disabled={busy || !!nameProblem || username.length < 3}
            onClick={() => claimUsername(username)}
            className="w-full font-medium text-white"
            style={{ ...primary, opacity: busy || !!nameProblem || username.length < 3 ? 0.4 : 1 }}
          >
            {busy ? 'Checking…' : 'Claim it'}
          </button>

          {/*
            The way out. This sheet is opened by AccountGate, which cannot be dismissed — if
            claiming fails for any reason (an expired session being the likely one) there is
            otherwise no escape from this screen at all.
          */}
          <button
            type="button"
            disabled={busy}
            onClick={() => void signOut()}
            className="w-full"
            style={{ fontSize: 11.5, color: 'var(--muted)', padding: '12px 0 2px' }}
          >
            Sign out instead
          </button>
        </div>
      </BottomSheet>
    )
  }

  // --- asking where to send the reset link --------------------------------------
  if (step === 'forgot') {
    return (
      <BottomSheet open={open} onClose={onClose} label="Reset your password">
        <div style={{ padding: '6px 15px 0' }}>
          <h2 className="font-num font-bold" style={{ fontSize: 18, letterSpacing: '-0.02em' }}>
            Reset your password
          </h2>
          <p style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4, lineHeight: 1.45 }}>
            Tell us the email on your account and we will send you a link to set a new password.
          </p>

          <div style={{ marginTop: 14 }}>
            <SectionLabel>Email</SectionLabel>
            <input
              aria-label="Email address"
              type="email"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ ...field, marginTop: 8 }}
            />
          </div>

          {error && <Problem>{error}</Problem>}

          <button
            type="button"
            disabled={!emailOk || busy}
            onClick={() => sendReset(email)}
            className="w-full font-medium text-white"
            style={{ ...primary, opacity: !emailOk || busy ? 0.4 : 1 }}
          >
            {busy ? 'Sending…' : 'Send reset link'}
          </button>

          <button
            type="button"
            onClick={() => {
              reset()
              setTab('signin')
            }}
            className="w-full"
            style={{ fontSize: 11.5, color: 'var(--muted)', padding: '12px 0 2px' }}
          >
            Back to sign in
          </button>
        </div>
      </BottomSheet>
    )
  }

  // --- setting a new password, having followed the reset link --------------------
  if (step === 'recovering') {
    return (
      <BottomSheet open={open} onClose={onClose} label="Set a new password">
        <div style={{ padding: '6px 15px 0' }}>
          <h2 className="font-num font-bold" style={{ fontSize: 18, letterSpacing: '-0.02em' }}>
            Set a new password
          </h2>
          <p style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4, lineHeight: 1.45 }}>
            Pick something you will remember. You will use it to sign in from now on.
          </p>

          <div style={{ marginTop: 14 }}>
            <SectionLabel>New password</SectionLabel>
            <div
              className="flex items-center"
              style={{ ...field, marginTop: 8, gap: 8, padding: '4px 6px 4px 13px' }}
            >
              <input
                aria-label="New password"
                type={showPassword ? 'text' : 'password'}
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="new-password"
                placeholder={`At least ${MIN_PASSWORD} characters`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-transparent"
                style={{ fontSize: 14, padding: '8px 0' }}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
                className="shrink-0"
                style={{ fontSize: 11, color: 'var(--muted)', padding: '8px 9px' }}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <p
              style={{
                fontSize: 10.5,
                color: password && !passwordOk ? 'var(--danger-text)' : 'var(--muted)',
                marginTop: 6,
              }}
            >
              {password && !passwordOk
                ? `${MIN_PASSWORD - password.length} more ${MIN_PASSWORD - password.length === 1 ? 'character' : 'characters'} needed.`
                : `At least ${MIN_PASSWORD} characters.`}
            </p>
          </div>

          {error && <Problem>{error}</Problem>}

          <button
            type="button"
            disabled={!passwordOk || busy}
            onClick={() => updatePassword(password)}
            className="w-full font-medium text-white"
            style={{ ...primary, opacity: !passwordOk || busy ? 0.4 : 1 }}
          >
            {busy ? 'Saving…' : 'Save password'}
          </button>
        </div>
      </BottomSheet>
    )
  }

  // --- waiting on an emailed confirmation or reset ------------------------------
  if (step === 'confirm') {
    const resetting = confirmKind === 'reset'
    return (
      <BottomSheet open={open} onClose={onClose} label="Check your email">
        <div style={{ padding: '6px 15px 0' }}>
          <h2 className="font-num font-bold" style={{ fontSize: 18, letterSpacing: '-0.02em' }}>
            Check your email
          </h2>
          <p style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4, lineHeight: 1.5 }}>
            {resetting ? (
              <>
                We sent a reset link to <span style={{ color: 'var(--ink)' }}>{email}</span>. Open it
                and you can set a new password right here.
              </>
            ) : (
              <>
                We sent a link to <span style={{ color: 'var(--ink)' }}>{email}</span>. Open it to
                finish creating your account.
              </>
            )}
          </p>
          <p style={{ fontSize: 10.5, color: 'var(--muted-soft)', marginTop: 8, lineHeight: 1.45 }}>
            Nothing after a minute or two? Check spam — and that the address above is right.
          </p>
          <button
            type="button"
            onClick={() => {
              reset()
              setTab('signin')
            }}
            className="w-full font-medium text-white"
            style={primary}
          >
            Back to sign in
          </button>
        </div>
      </BottomSheet>
    )
  }

  // --- email + password ---------------------------------------------------------
  const signingIn = tab === 'signin'

  return (
    <BottomSheet open={open} onClose={onClose} label={signingIn ? 'Sign in' : 'Create your account'}>
      <div style={{ padding: '6px 15px 0' }}>
        <h2 className="font-num font-bold" style={{ fontSize: 18, letterSpacing: '-0.02em' }}>
          {signingIn ? 'Welcome back' : 'Save your progress'}
        </h2>
        <p style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4, lineHeight: 1.45 }}>
          {signingIn
            ? 'Sign in and your goals come with you.'
            : pendingLabel
              ? `Create an account and “${pendingLabel}” is yours on every device.`
              : 'Create an account so your goals survive losing this phone.'}
        </p>

        <div className="flex" style={{ gap: 5, marginTop: 14 }}>
          {(['signup', 'signin'] as const).map((t) => {
            const on = tab === t
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setTab(t)
                  reset()
                }}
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
                {t === 'signup' ? 'Create account' : 'Sign in'}
              </button>
            )
          })}
        </div>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>Email</SectionLabel>
          <input
            aria-label="Email address"
            type="email"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ ...field, marginTop: 8 }}
          />
        </div>

        <div style={{ marginTop: 14 }}>
          <SectionLabel>Password</SectionLabel>
          <div className="flex items-center" style={{ ...field, marginTop: 8, gap: 8, padding: '4px 6px 4px 13px' }}>
            <input
              aria-label="Password"
              type={showPassword ? 'text' : 'password'}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete={signingIn ? 'current-password' : 'new-password'}
              placeholder={signingIn ? 'Your password' : `At least ${MIN_PASSWORD} characters`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-transparent"
              style={{ fontSize: 14, padding: '8px 0' }}
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((v) => !v)}
              className="shrink-0"
              style={{ fontSize: 11, color: 'var(--muted)', padding: '8px 9px' }}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          {!signingIn && (
            <p
              style={{
                fontSize: 10.5,
                color: password && !passwordOk ? 'var(--danger-text)' : 'var(--muted)',
                marginTop: 6,
              }}
            >
              {password && !passwordOk
                ? `${MIN_PASSWORD - password.length} more ${MIN_PASSWORD - password.length === 1 ? 'character' : 'characters'} needed.`
                : `At least ${MIN_PASSWORD} characters.`}
            </p>
          )}
        </div>

        {!isConfigured && (
          <Problem>
            Not connected to a backend yet. Add your Supabase URL and anon key to
            <span className="font-num"> .env.local</span> and restart.
          </Problem>
        )}
        {error && <Problem>{error}</Problem>}

        <button
          type="button"
          disabled={!canSubmit}
          onClick={() => (signingIn ? signIn(email, password) : signUp(email, password))}
          className="w-full font-medium text-white"
          style={{ ...primary, opacity: canSubmit ? 1 : 0.4 }}
        >
          {busy ? 'One moment…' : signingIn ? 'Sign in' : 'Create account'}
        </button>

        {signingIn && (
          // Always tappable. Gating this on the email field meant it either did nothing, or fired
          // off a real email using whatever happened to be left in the box — which reads as mail
          // arriving out of nowhere. It now opens a screen that asks.
          <button
            type="button"
            disabled={busy}
            onClick={beginForgot}
            className="w-full"
            style={{ fontSize: 11.5, color: 'var(--muted)', padding: '12px 0 0' }}
          >
            Forgot your password?
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full"
          style={{ fontSize: 11.5, color: 'var(--muted)', padding: '10px 0 2px' }}
        >
          {signingIn ? 'Not now' : 'Keep looking around'}
        </button>
      </div>
    </BottomSheet>
  )
}

function Problem({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="flex"
      style={{
        gap: 7,
        fontSize: 11,
        lineHeight: 1.45,
        color: 'var(--danger-text)',
        background: 'var(--danger-tint)',
        borderRadius: 12,
        padding: '10px 12px',
        marginTop: 12,
      }}
    >
      <Icon name="alert-triangle" size={13} className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  )
}
