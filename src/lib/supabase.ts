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
