import type { ReactNode } from 'react'

/** Hand-rolled icon set — 24×24, stroke, currentColor. No icon package. */
export type IconName =
  | 'barbell' | 'brain' | 'wallet' | 'flame' | 'tool' | 'heart'
  | 'home' | 'target' | 'chart' | 'user' | 'plus' | 'minus' | 'trash'
  | 'check' | 'x' | 'chevron-left' | 'chevron-right' | 'arrow-left'
  | 'quote' | 'sparkles' | 'trending-down' | 'trending-up' | 'repeat'
  | 'list-check' | 'clock' | 'grip' | 'cloud-check' | 'refresh'
  | 'alert-triangle' | 'more' | 'backspace' | 'sliders' | 'pencil'
  | 'house' | 'cart' | 'car' | 'bolt' | 'ticket' | 'piggy' | 'credit-card' | 'coins' | 'report'

const P: Record<IconName, ReactNode> = {
  barbell: (
    <>
      <path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10" />
    </>
  ),
  brain: (
    <>
      <path d="M12 5a3 3 0 0 0-6 0 3 3 0 0 0-1.5 5.5A3 3 0 0 0 6 16a3 3 0 0 0 6 1z" />
      <path d="M12 5a3 3 0 0 1 6 0 3 3 0 0 1 1.5 5.5A3 3 0 0 1 18 16a3 3 0 0 1-6 1z" />
    </>
  ),
  wallet: (
    <>
      <path d="M3.5 8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1" />
      <path d="M3.5 8v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
      <path d="M20.5 9.5H16.5a2.5 2.5 0 0 0 0 5h4z" />
    </>
  ),
  flame: (
    <>
      <path d="M12 21a6 6 0 0 1-6-6c0-3.3 2.1-5.4 3.5-7.3C10.7 6 11.6 4.6 12 3c.5 1.9 1.8 3.5 3.1 4.9C16.4 9.4 18 11.6 18 15a6 6 0 0 1-6 6z" />
      <path d="M12 21a2.7 2.7 0 0 1-2.7-2.7c0-1.6 1.4-2.5 2.2-3.8.9 1.3 3.2 2.2 3.2 3.8A2.7 2.7 0 0 1 12 21z" />
    </>
  ),
  tool: (
    <>
      <path d="M14.5 5.5a4 4 0 0 0 5 5L21 9a5.5 5.5 0 0 1-7.6 6.4L7 21.8 4.2 19l6.4-6.4A5.5 5.5 0 0 1 17 5z" />
    </>
  ),
  heart: (
    <>
      <path d="M12 20s-7-4.4-7-9.2A3.9 3.9 0 0 1 12 8.4a3.9 3.9 0 0 1 7 2.4C19 15.6 12 20 12 20z" />
    </>
  ),
  home: (
    <>
      <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  chart: (
    <>
      <path d="M5 20V11M12 20V5M19 20v-6" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
  minus: (
    <>
      <path d="M5 12h14" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M10 4h4a1 1 0 0 1 1 1v2H9V5a1 1 0 0 1 1-1z" />
      <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
      <path d="M10.5 11v6M13.5 11v6" />
    </>
  ),
  check: (
    <>
      <path d="M5 12.5 10 17.5 19 7" />
    </>
  ),
  x: (
    <>
      <path d="M6 6l12 12M18 6 6 18" />
    </>
  ),
  'chevron-left': (
    <>
      <path d="M15 5 8 12l7 7" />
    </>
  ),
  'chevron-right': (
    <>
      <path d="M9 5l7 7-7 7" />
    </>
  ),
  'arrow-left': (
    <>
      <path d="M19 12H5M11 6 5 12l6 6" />
    </>
  ),
  quote: (
    <>
      <path d="M9.5 6C6.9 7.3 5.5 9.6 5.5 13v5h5.5v-6H8.2c0-2.1.6-3.6 2.3-4.6zM19.5 6c-2.6 1.3-4 3.6-4 7v5H21v-6h-2.8c0-2.1.6-3.6 2.3-4.6z" fill="currentColor" stroke="none" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3.5 13.6 8 18 9.5 13.6 11 12 15.5 10.4 11 6 9.5 10.4 8z" />
      <path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
    </>
  ),
  'trending-down': (
    <>
      <path d="M4 7.5 10 13.5l3.5-3.5L20 16.5" />
      <path d="M20 11.5v5h-5" />
    </>
  ),
  'trending-up': (
    <>
      <path d="M4 16.5 10 10.5l3.5 3.5L20 7.5" />
      <path d="M20 12.5v-5h-5" />
    </>
  ),
  repeat: (
    <>
      <path d="M4 9a4 4 0 0 1 4-4h9l-2.5-2.5M20 15a4 4 0 0 1-4 4H7l2.5 2.5" />
    </>
  ),
  'list-check': (
    <>
      <path d="M10 7h10M10 12h10M10 17h10" />
      <path d="M4 7l1.4 1.4L8 5.8M4 16.6 5.4 18 8 15.4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  grip: (
    <>
      <circle cx="9" cy="6" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="6" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="9" cy="18" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="18" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  'cloud-check': (
    <>
      <path d="M7 18a4 4 0 0 1 .4-8 5 5 0 0 1 9.4 1.3A3.4 3.4 0 0 1 16.5 18z" />
      <path d="M9.5 13.8 11.3 15.6 14.8 12" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <path d="M20 4v4.5h-4.5" />
    </>
  ),
  'alert-triangle': (
    <>
      <path d="M12 4.5 21 19.5H3z" />
      <path d="M12 10v4M12 17h.01" />
    </>
  ),
  more: (
    <>
      <circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  backspace: (
    <>
      <path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z" />
      <path d="M12.5 9.5 17 14M17 9.5 12.5 14" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h11M18.5 7H20M4 17h4M11.5 17H20M4 12h7M14.5 12H20" />
      <circle cx="16.5" cy="7" r="2" />
      <circle cx="9.5" cy="17" r="2" />
      <circle cx="12.5" cy="12" r="2" />
    </>
  ),
  pencil: (
    <>
      <path d="M16.5 4.5 19.5 7.5 8 19H5v-3z" />
    </>
  ),
  house: (
    <>
      <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
      <path d="M9.5 20v-5h5v5" />
    </>
  ),
  cart: (
    <>
      <path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h7.8a1.5 1.5 0 0 0 1.5-1.2L19.5 7H6" />
      <circle cx="9.5" cy="19" r="1.4" />
      <circle cx="16.5" cy="19" r="1.4" />
    </>
  ),
  car: (
    <>
      <path d="M4.5 16.5v2a.5.5 0 0 0 .5.5h2a.5.5 0 0 0 .5-.5v-2M16.5 16.5v2a.5.5 0 0 0 .5.5h2a.5.5 0 0 0 .5-.5v-2" />
      <path d="M3.5 16.5v-4l2-5A1.5 1.5 0 0 1 7 6.5h10a1.5 1.5 0 0 1 1.5 1l2 5v4z" />
      <path d="M3.5 12.5h17M7 15h1.5M15.5 15H17" />
    </>
  ),
  bolt: (
    <>
      <path d="M13.5 3 5.5 13.5h5L10 21l8-10.5h-5z" />
    </>
  ),
  ticket: (
    <>
      <path d="M3.5 9.5V7a1 1 0 0 1 1-1h15a1 1 0 0 1 1 1v2.5a2.5 2.5 0 0 0 0 5V17a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-2.5a2.5 2.5 0 0 0 0-5z" />
      <path d="M14 6.5v11" />
    </>
  ),
  piggy: (
    <>
      <path d="M15 7a6.5 6.5 0 0 1 4.3 4H21v3.5h-1.7a6.6 6.6 0 0 1-2.3 2.7V19a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1v-.6a7.5 7.5 0 0 1-2 0V19a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-1.8A6.4 6.4 0 0 1 5.5 12 6 6 0 0 1 11 6.5h4z" />
      <path d="M11 6.5 9.5 3.8a4 4 0 0 0-2.8 2.9" />
      <circle cx="15.5" cy="11" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  'credit-card': (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="M3 10h18M6.5 14.5h3" />
    </>
  ),
  report: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M9 17v-3M12 17v-5M15 17v-2" />
    </>
  ),
  coins: (
    <>
      <ellipse cx="12" cy="6.5" rx="7" ry="2.8" />
      <path d="M5 6.5v5c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-5" />
      <path d="M5 11.5v5c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-5" />
    </>
  ),
}

export function Icon({
  name,
  size = 18,
  strokeWidth = 1.8,
  className,
}: {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {P[name]}
    </svg>
  )
}
