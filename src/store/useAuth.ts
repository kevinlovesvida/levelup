import { useEffect } from 'react'
import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import { isUsernameFree, supabase, usernameProblem } from '../lib/supabase'

export type AuthStep = 'idle' | 'forgot' | 'confirm' | 'naming' | 'recovering' | 'done'

/** Which email we told them to go and look for — the two screens read very differently. */
export type ConfirmKind = 'signup' | 'reset'

type AuthState = {
  session: Session | null
  username: string | null
  ready: boolean
  email: string
  step: AuthStep
  confirmKind: ConfirmKind
  /** signUp found an existing account: the sheet should flip to its sign-in side. */
  suggestSignIn: boolean
  busy: boolean
  error: string | null

  setSession: (s: Session | null) => void
  loadProfile: () => Promise<void>
  setEmail: (v: string) => void
  reset: () => void
  signUp: (email: string, password: string) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  sendReset: (email: string) => Promise<void>
  beginForgot: () => void
  beginRecovery: () => void
  updatePassword: (password: string) => Promise<void>
  claimUsername: (username: string) => Promise<void>
  resumeFromSession: () => Promise<void>
  signOut: () => Promise<void>
}

function message(err: unknown): string {
  const e = err as { message?: string; code?: string }
  if (e?.code === '23505') return 'That username was just taken. Try another.'
  const raw = e?.message ?? ''
  // Supabase's wording is accurate but unhelpful when you are staring at a login box.
  if (/invalid login credentials/i.test(raw)) return 'That email and password do not match.'
  if (/user already registered/i.test(raw)) return 'That email already has an account. Sign in instead.'
  if (/password should be at least/i.test(raw)) return 'Use at least 8 characters.'
  if (/email not confirmed/i.test(raw)) return 'Confirm your email first — check your inbox.'
  if (/should be different from the old/i.test(raw)) return 'That is already your password. Pick a new one.'
  if (/same.*password/i.test(raw)) return 'That is already your password. Pick a new one.'
  if (/auth session missing|session.*expired/i.test(raw)) {
    return 'That reset link has expired. Request a new one.'
  }
  if (/rate limit|too many/i.test(raw)) return 'Too many attempts. Wait a minute and try again.'
  return raw || 'Something went wrong. Try again.'
}

/** Supabase puts "#access_token=…&type=recovery" on the URL when a reset link is followed. */
function urlHasRecoveryToken(): boolean {
  if (typeof window === 'undefined') return false
  return /type=recovery/.test(window.location.hash) || /type=recovery/.test(window.location.search)
}

/** Drop the token fragment so a refresh does not reopen the reset screen. */
function scrubUrl() {
  if (typeof window === 'undefined') return
  window.history.replaceState(null, '', window.location.pathname)
}

async function usernameFor(uid: string): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.from('profiles').select('username').eq('id', uid).maybeSingle()
  return data?.username ?? null
}

export const useAuth = create<AuthState>((set) => ({
  session: null,
  username: null,
  ready: false,
  email: '',
  step: 'idle',
  confirmKind: 'signup',
  suggestSignIn: false,
  busy: false,
  error: null,

  setSession: (session) => {
    set({ session, ready: true })
    if (!session) set({ username: null })
  },

  loadProfile: async () => {
    if (!supabase) return
    const { data } = await supabase.auth.getSession()
    const uid = data.session?.user.id
    if (!uid) return set({ username: null })
    set({ username: await usernameFor(uid) })
  },
  setEmail: (email) => set({ email, error: null, suggestSignIn: false }),
  reset: () => set({ step: 'idle', busy: false, error: null, suggestSignIn: false }),

  /**
   * Creating an account.
   *
   * Two things make this less obvious than it looks:
   *
   * 1. Whether a session comes back depends on the project's "Confirm email" setting — off and
   *    they are in immediately, on and they must click the link first. Both are handled.
   *
   * 2. Signing up with an email that ALREADY has an account does not error. Supabase returns a
   *    success with an obfuscated user and sends no mail, deliberately, so that a stranger cannot
   *    use this form to discover who is registered. The giveaway is an empty `identities` array.
   *    Without checking it we send people to a "check your email" screen for mail that is never
   *    coming, which is precisely the dead end it looks like.
   */
  signUp: async (email, password) => {
    if (!supabase) return set({ error: 'Sign-in is not connected yet.' })
    set({ busy: true, error: null, suggestSignIn: false })
    const clean = email.trim().toLowerCase()
    const { data, error } = await supabase.auth.signUp({
      email: clean,
      password,
      options: { emailRedirectTo: window.location.origin },
    })
    if (error) {
      return set({
        busy: false,
        error: message(error),
        suggestSignIn: /already registered/i.test(error.message ?? ''),
      })
    }

    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      return set({
        busy: false,
        email: clean,
        step: 'idle',
        suggestSignIn: true,
        error: 'That email already has an account. Sign in below, or reset your password.',
      })
    }

    if (!data.session) {
      return set({ busy: false, email: clean, step: 'confirm', confirmKind: 'signup' })
    }
    set({ busy: false, email: clean, session: data.session, step: 'naming' })
  },

  signIn: async (email, password) => {
    if (!supabase) return set({ error: 'Sign-in is not connected yet.' })
    set({ busy: true, error: null, suggestSignIn: false })
    const clean = email.trim().toLowerCase()
    const { data, error } = await supabase.auth.signInWithPassword({ email: clean, password })
    if (error) return set({ busy: false, error: message(error) })

    // An existing account has a username already; one made before this screen existed may not.
    const username = await usernameFor(data.user.id)
    set({
      busy: false,
      email: clean,
      session: data.session,
      username,
      step: username ? 'done' : 'naming',
    })
  },

  sendReset: async (email) => {
    if (!supabase) return
    set({ busy: true, error: null })
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: window.location.origin,
    })
    set({
      busy: false,
      email: email.trim().toLowerCase(),
      error: error ? message(error) : null,
      step: error ? 'idle' : 'confirm',
      confirmKind: 'reset',
    })
  },

  beginForgot: () => set({ step: 'forgot', busy: false, error: null, suggestSignIn: false }),

  beginRecovery: () => set({ step: 'recovering', busy: false, error: null }),

  /**
   * The second half of a password reset. Following the emailed link signs them in on a recovery
   * session, which is not the same as having a password — without this screen they end up back in
   * the app with the old password still in force and no way to change it.
   */
  updatePassword: async (password) => {
    if (!supabase) return
    set({ busy: true, error: null })
    const { error } = await supabase.auth.updateUser({ password })
    if (error) return set({ busy: false, error: message(error) })

    scrubUrl()
    const { data } = await supabase.auth.getSession()
    const uid = data.session?.user.id
    const username = uid ? await usernameFor(uid) : null
    set({
      busy: false,
      session: data.session,
      username,
      step: username ? 'done' : 'naming',
    })
  },

  claimUsername: async (username) => {
    if (!supabase) return
    const clean = username.trim().toLowerCase()
    const problem = usernameProblem(clean)
    if (problem) return set({ error: problem })

    set({ busy: true, error: null })
    try {
      if (!(await isUsernameFree(clean))) {
        return set({ busy: false, error: 'That username is taken.' })
      }
      const { data: sessionData } = await supabase.auth.getSession()
      const uid = sessionData.session?.user.id
      if (!uid) return set({ busy: false, error: 'Your session expired. Start again.' })

      // The unique index is the real guard — a 23505 here means someone beat us to it.
      const { error } = await supabase.from('profiles').insert({
        id: uid,
        username: clean,
        home_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      })
      if (error) return set({ busy: false, error: message(error) })
      set({ busy: false, step: 'done', username: clean })
    } catch (err) {
      set({ busy: false, error: message(err) })
    }
  },

  /**
   * Called when a session turns up without us asking — i.e. they clicked an emailed link instead
   * of typing a password. Picks the flow back up wherever it left off.
   */
  resumeFromSession: async () => {
    if (!supabase) return
    const { data } = await supabase.auth.getSession()
    const uid = data.session?.user.id
    if (!uid) return
    const username = await usernameFor(uid)
    set({
      session: data.session,
      busy: false,
      error: null,
      username,
      step: username ? 'done' : 'naming',
    })
  },

  /**
   * Signing out is the escape hatch from a half-finished signup, so it has to work even when the
   * session is the thing that is broken. A failed network call must not leave the store believing
   * it is still signed in — that is the state someone is trying to get out of.
   */
  signOut: async () => {
    try {
      await supabase?.auth.signOut()
    } catch {
      // Already gone, expired, or offline. Clearing local state below is what matters.
    }
    scrubUrl()
    set({
      session: null,
      username: null,
      step: 'idle',
      email: '',
      error: null,
      suggestSignIn: false,
      busy: false,
    })
  },
}))

// Dev only. The emailed-link flows are awkward to reach by hand, and a dynamic import gets a
// separate module instance under Vite's versioned URLs, so this is the only reliable handle on
// the store React is actually subscribed to. Stripped from production builds.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as unknown as { __auth?: typeof useAuth }).__auth = useAuth
}

/** Keeps the store in step with Supabase's own session lifecycle. */
export function useAuthListener() {
  const setSession = useAuth((s) => s.setSession)
  useEffect(() => {
    if (!supabase) {
      setSession(null)
      return
    }

    // The recovery fragment is read before the client consumes and clears it. onAuthStateChange
    // also reports PASSWORD_RECOVERY, but only if we are subscribed before it processes the URL —
    // a race we would rather not depend on.
    const recovering = urlHasRecoveryToken()

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (data.session) {
        if (recovering) useAuth.getState().beginRecovery()
        else void useAuth.getState().loadProfile()
      }
    })

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      if (event === 'PASSWORD_RECOVERY') return useAuth.getState().beginRecovery()
      if (session && useAuth.getState().step !== 'recovering') {
        void useAuth.getState().loadProfile()
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [setSession])
}

export function useIsSignedIn() {
  return useAuth((s) => Boolean(s.session))
}
