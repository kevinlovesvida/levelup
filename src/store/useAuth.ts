import { useEffect } from 'react'
import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import { isUsernameFree, supabase, usernameProblem } from '../lib/supabase'

export type AuthStep = 'idle' | 'confirm' | 'naming' | 'done'

type AuthState = {
  session: Session | null
  username: string | null
  ready: boolean
  email: string
  step: AuthStep
  busy: boolean
  error: string | null

  setSession: (s: Session | null) => void
  loadProfile: () => Promise<void>
  setEmail: (v: string) => void
  reset: () => void
  signUp: (email: string, password: string) => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  sendReset: (email: string) => Promise<void>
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
  return raw || 'Something went wrong. Try again.'
}

export const useAuth = create<AuthState>((set) => ({
  session: null,
  username: null,
  ready: false,
  email: '',
  step: 'idle',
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
    const { data: profile } = await supabase
      .from('profiles')
      .select('username')
      .eq('id', uid)
      .maybeSingle()
    set({ username: profile?.username ?? null })
  },
  setEmail: (email) => set({ email, error: null }),
  reset: () => set({ step: 'idle', busy: false, error: null }),

  /**
   * Creating an account. Whether a session comes back depends on the project's "Confirm email"
   * setting: off and they are in immediately, on and they must click the link in their inbox
   * first. Both are handled rather than assuming one.
   */
  signUp: async (email, password) => {
    if (!supabase) return set({ error: 'Sign-in is not connected yet.' })
    set({ busy: true, error: null })
    const clean = email.trim().toLowerCase()
    const { data, error } = await supabase.auth.signUp({
      email: clean,
      password,
      options: { emailRedirectTo: window.location.origin },
    })
    if (error) return set({ busy: false, error: message(error) })

    if (!data.session) {
      return set({ busy: false, email: clean, step: 'confirm' })
    }
    set({ busy: false, email: clean, session: data.session, step: 'naming' })
  },

  signIn: async (email, password) => {
    if (!supabase) return set({ error: 'Sign-in is not connected yet.' })
    set({ busy: true, error: null })
    const clean = email.trim().toLowerCase()
    const { data, error } = await supabase.auth.signInWithPassword({ email: clean, password })
    if (error) return set({ busy: false, error: message(error) })

    // An existing account has a username already; one made before this screen existed may not.
    const { data: profile } = await supabase
      .from('profiles')
      .select('username')
      .eq('id', data.user.id)
      .maybeSingle()

    set({
      busy: false,
      email: clean,
      session: data.session,
      username: profile?.username ?? null,
      step: profile?.username ? 'done' : 'naming',
    })
  },

  sendReset: async (email) => {
    if (!supabase) return
    set({ busy: true, error: null })
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: window.location.origin,
    })
    set({ busy: false, error: error ? message(error) : null, step: error ? 'idle' : 'confirm' })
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
   * Called when a session turns up without us asking — i.e. they clicked the emailed link
   * instead of typing the code. Picks the flow back up wherever it left off.
   */
  resumeFromSession: async () => {
    if (!supabase) return
    const { data } = await supabase.auth.getSession()
    const uid = data.session?.user.id
    if (!uid) return
    const { data: profile } = await supabase
      .from('profiles')
      .select('username')
      .eq('id', uid)
      .maybeSingle()
    set({
      session: data.session,
      busy: false,
      error: null,
      username: profile?.username ?? null,
      step: profile?.username ? 'done' : 'naming',
    })
  },

  signOut: async () => {
    await supabase?.auth.signOut()
    set({ session: null, username: null, step: 'idle', email: '', error: null })
  },
}))

/** Keeps the store in step with Supabase's own session lifecycle. */
export function useAuthListener() {
  const setSession = useAuth((s) => s.setSession)
  useEffect(() => {
    if (!supabase) {
      setSession(null)
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (data.session) void useAuth.getState().loadProfile()
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setSession(session)
      if (session) void useAuth.getState().loadProfile()
    })
    return () => sub.subscription.unsubscribe()
  }, [setSession])
}

export function useIsSignedIn() {
  return useAuth((s) => Boolean(s.session))
}
