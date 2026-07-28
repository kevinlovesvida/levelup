/**
 * Supabase client.
 *
 * The anon key is meant to be public — it ships in the bundle and is safe there, because Row
 * Level Security is what actually protects the data. The service_role key must never appear in
 * this file or anywhere else in the frontend.
 *
 * With no env vars set the app still runs, entirely local, and `isConfigured` is false. That is
 * what lets someone browse before they have an account.
 */
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && anonKey)

/**
 * What the emailed link said, read before anything else touches it.
 *
 * `detectSessionInUrl` makes the client consume the hash and scrub it from the address bar as
 * part of its own start-up, which begins the moment `createClient` runs a few lines below. Any
 * later reader — a React effect, a router, anything — finds an empty hash and cannot tell a
 * password reset apart from an ordinary sign-in. So this runs first, at module load.
 *
 * Recovery links land in the hash under the implicit flow and in the query string under PKCE;
 * both are checked so this survives a change of flowType.
 */
export const initialAuthParams: {
  type: string | null
  error: string | null
  errorCode: string | null
  errorDescription: string | null
} = (() => {
  const empty = { type: null, error: null, errorCode: null, errorDescription: null }
  if (typeof window === 'undefined') return empty
  try {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const query = new URLSearchParams(window.location.search)
    const pick = (k: string) => hash.get(k) ?? query.get(k)
    return {
      type: pick('type'),
      error: pick('error'),
      errorCode: pick('error_code'),
      errorDescription: pick('error_description'),
    }
  } catch {
    return empty
  }
})()

/** Phone sign-up needs a paid SMS provider wired into Supabase; off until that exists. */
export const phoneAuthEnabled = import.meta.env.VITE_PHONE_AUTH === 'true'

export const supabase = isConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export const USERNAME_RULE = /^[a-z0-9_]{3,20}$/

export function usernameProblem(value: string): string | null {
  const v = value.trim()
  if (v.length < 3) return 'At least 3 characters.'
  if (v.length > 20) return 'At most 20 characters.'
  if (v !== v.toLowerCase()) return 'Lowercase only.'
  if (!USERNAME_RULE.test(v)) return 'Letters, numbers and underscores only.'
  return null
}

/**
 * Advisory only. The unique index on profiles.username is the real guard, so the caller still
 * has to handle a 23505 when two people pick the same name at the same moment.
 */
export async function isUsernameFree(candidate: string): Promise<boolean> {
  if (!supabase) return true
  const { data, error } = await supabase.rpc('username_available', { candidate })
  if (error) throw error
  return Boolean(data)
}
