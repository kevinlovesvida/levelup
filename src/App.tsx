import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useRef } from 'react'
import { AppShell } from './components/AppShell'
import { useDevStateFromUrl } from './dev/DevStates'
import { useAuthListener, useAuth } from './store/useAuth'
import { SignUpSheet } from './components/SignUpSheet'
import { useStore } from './store/useStore'
import { useCloudSync } from './store/useCloudSync'
import Welcome from './screens/Welcome'
import Today from './screens/Today'
import Goals from './screens/Goals'
import GoalNew from './screens/GoalNew'
import GoalDetail from './screens/GoalDetail'
import GoalReview from './screens/GoalReview'
import Stats from './screens/Stats'
import Budget from './screens/Budget'
import You from './screens/You'

export default function App() {
  return (
    <BrowserRouter>
      <Routed />
    </BrowserRouter>
  )
}

function Routed() {
  useDevStateFromUrl()
  useAuthListener()
  useCloudSync()
  const { pathname } = useLocation()
  // Nothing created and never onboarded: send them to the intro rather than an empty Today.
  const firstRun = useStore((s) => !s.onboarded && s.goals.length === 0)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      <AccountGate />
      <Routes>
      <Route path="/welcome" element={<Welcome />} />
      <Route path="/goals/new" element={<GoalNew />} />
      <Route
        path="/goals/:id/review"
        element={
          <AppShell nav={false}>
            <GoalReview />
          </AppShell>
        }
      />
      <Route
        path="/goals/:id"
        element={
          <AppShell>
            <GoalDetail />
          </AppShell>
        }
      />
      <Route
        path="/"
        element={
          firstRun ? (
            <Navigate to="/welcome" replace />
          ) : (
            <AppShell>
              <Today />
            </AppShell>
          )
        }
      />
      <Route
        path="/goals"
        element={
          <AppShell>
            <Goals />
          </AppShell>
        }
      />
      <Route
        path="/stats"
        element={
          <AppShell>
            <Stats />
          </AppShell>
        }
      />
      <Route
        path="/budget"
        element={
          <AppShell>
            <Budget />
          </AppShell>
        }
      />
      <Route
        path="/you"
        element={
          <AppShell>
            <You />
          </AppShell>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

/**
 * Following an emailed link reloads the app at "/", far away from the wizard that opened the
 * signup sheet. Without this, someone lands verified but with no username and no way to set one —
 * or, after a reset link, signed in on a recovery session with no way to choose a password.
 */
function AccountGate() {
  const session = useAuth((s) => s.session)
  const step = useAuth((s) => s.step)
  const linkProblem = useAuth((s) => s.linkProblem)
  const resumeFromSession = useAuth((s) => s.resumeFromSession)
  const setOnboarded = useStore((s) => s.setOnboarded)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const asked = useRef(false)

  useEffect(() => {
    // Resuming decides between "name yourself" and "done", so it must not run during a reset —
    // it would send them into the app with the password still unchanged.
    if (session && !asked.current && step !== 'recovering') {
      asked.current = true
      void resumeFromSession()
    }
    if (!session) asked.current = false
  }, [session, step, resumeFromSession])

  /**
   * Landing them in the app once the account flow finishes.
   *
   * This cannot go through the sheet's own onDone: this gate derives `open` from `step`, so
   * reaching 'done' closes the sheet in the same render that would have reported it, and the
   * callback never runs. Welcome's copy of the sheet holds `open` in its own state, which is why
   * it works there and silently did nothing here — you finish a password reset and stay looking
   * at the sign-up pitch.
   */
  useEffect(() => {
    if (!session || step !== 'done') return
    setOnboarded(true)
    if (pathname === '/welcome') navigate('/', { replace: true })
  }, [session, step, pathname, navigate, setOnboarded])

  return (
    <SignUpSheet
      // A dead link produces no session at all, so it needs opening on its own terms — otherwise
      // following one just lands on a normal-looking app with no hint of what went wrong.
      open={(Boolean(session) && (step === 'naming' || step === 'recovering')) || Boolean(linkProblem)}
      onClose={() => undefined}
      onDone={() => undefined}
    />
  )
}
