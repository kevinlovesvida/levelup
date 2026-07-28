/**
 * Hold the viewport still.
 *
 * `user-scalable=no` is enough on Android, but iOS Safari has deliberately ignored it since
 * iOS 10 — Apple treats zoom as an accessibility guarantee. The only thing Safari still honours
 * is a refused `gesture*` event, which is what this does.
 *
 * Double-tap zoom is handled by `touch-action: pan-y` in index.css rather than by cancelling
 * touchend, because cancelling touchend also swallows the click and would break fast tapping
 * on a checkbox.
 *
 * The escape hatch this leaves intact: iOS system zoom (Settings → Accessibility → Zoom) works
 * over any app and is unaffected by any of this.
 */
export function lockViewport() {
  if (typeof document === 'undefined') return

  const refuse = (e: Event) => e.preventDefault()

  // Non-standard WebKit events — pinch and rotate. Ignored everywhere else, harmlessly.
  document.addEventListener('gesturestart', refuse, { passive: false })
  document.addEventListener('gesturechange', refuse, { passive: false })
  document.addEventListener('gestureend', refuse, { passive: false })

  // A two-finger drag can still scale on some iOS builds even with touch-action set.
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1) e.preventDefault()
    },
    { passive: false },
  )
}


/**
 * The first build cached local state in localStorage, which meant a signed-out visitor could
 * open the app and find someone else's goals — or their own from weeks ago. State is now
 * session-scoped, so clear the old key on the way past.
 */
export function clearLegacyCache() {
  try {
    localStorage.removeItem('levelup-local-v1')
  } catch {
    // Private mode can refuse storage entirely. Nothing to clean up in that case.
  }
}
