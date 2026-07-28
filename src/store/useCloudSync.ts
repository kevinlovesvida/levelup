import { useEffect, useRef } from 'react'
import { useAuth } from './useAuth'
import { useStore } from './useStore'
import { isEmptySnapshot, pullSnapshot, pushSnapshot } from '../lib/remote'
import type { Snapshot } from '../lib/remote'

const PUSH_DEBOUNCE_MS = 1200

function snapshotOf(): Snapshot {
  const s = useStore.getState()
  return {
    tracks: s.tracks,
    goals: s.goals,
    tasks: s.tasks,
    entries: s.entries,
    measurements: s.measurements,
    income: s.income,
    expenses: s.expenses,
    payments: s.payments,
  }
}

/**
 * Keeps the account and the device in step.
 *
 * On sign-in there are two cases, and getting them the wrong way round loses data:
 *
 *   - The account is empty and this device has work → they built goals before signing up, so
 *     that local work is the truth and gets claimed.
 *   - The account has anything → the server is the truth and replaces what is here, which is
 *     what makes a second device show your goals rather than an empty app.
 */
export function useCloudSync() {
  const uid = useAuth((a) => a.session?.user.id ?? null)
  const rev = useStore((s) => s.rev)
  const hydrate = useStore((s) => s.hydrate)
  const setCloud = useStore((s) => s.setCloud)

  const claimedFor = useRef<string | null>(null)
  const skipNextPush = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  // --- sign in: reconcile once -------------------------------------------------
  useEffect(() => {
    if (!uid) {
      claimedFor.current = null
      setCloud('off')
      return
    }
    if (claimedFor.current === uid) return
    claimedFor.current = uid

    void (async () => {
      setCloud('syncing')
      try {
        const remote = await pullSnapshot(uid)
        if (!remote) return setCloud('off')

        if (isEmptySnapshot(remote) && !isEmptySnapshot(snapshotOf())) {
          await pushSnapshot(uid, snapshotOf())
        } else {
          // Hydrating is not a user change, so it must not trigger a push back.
          skipNextPush.current = true
          hydrate(remote)
        }
        setCloud('saved')
      } catch (err) {
        setCloud('error', err instanceof Error ? err.message : 'Could not reach your account.')
      }
    })()
  }, [uid, hydrate, setCloud])

  // --- any change: push, debounced --------------------------------------------
  useEffect(() => {
    if (!uid || claimedFor.current !== uid) return
    if (skipNextPush.current) {
      skipNextPush.current = false
      return
    }

    window.clearTimeout(timer.current)
    setCloud('syncing')
    timer.current = window.setTimeout(() => {
      void (async () => {
        try {
          await pushSnapshot(uid, snapshotOf())
          setCloud('saved')
        } catch (err) {
          setCloud('error', err instanceof Error ? err.message : 'Could not save to your account.')
        }
      })()
    }, PUSH_DEBOUNCE_MS)

    return () => window.clearTimeout(timer.current)
  }, [rev, uid, setCloud])

  // --- a tab coming back to life may have missed changes from elsewhere --------
  useEffect(() => {
    if (!uid) return
    const onFocus = () => {
      void (async () => {
        try {
          const remote = await pullSnapshot(uid)
          if (remote && !isEmptySnapshot(remote)) {
            skipNextPush.current = true
            hydrate(remote)
            setCloud('saved')
          }
        } catch {
          // A failed refresh is not worth shouting about; the next push will report properly.
        }
      })()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [uid, hydrate, setCloud])
}
