import type { ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Icon } from './Icon'
import type { IconName } from './Icon'

/**
 * Five even destinations. The centre FAB is gone — it only stays centred with four tabs, and a
 * lopsided FAB reads worse than none. Creating a goal now lives in the Today and Goals headers.
 */
const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Today', icon: 'home' },
  { to: '/goals', label: 'Goals', icon: 'target' },
  { to: '/stats', label: 'Stats', icon: 'chart' },
  { to: '/budget', label: 'Budget', icon: 'wallet' },
  { to: '/you', label: 'You', icon: 'user' },
]

/** Phone layout centred at 480px on desktop, with the bottom bar becoming a left rail. */
export function AppShell({ children, nav = true }: { children: ReactNode; nav?: boolean }) {
  return (
    <div className="min-h-dvh bg-paper">
      <div className="mx-auto flex w-full justify-center md:max-w-[620px] md:gap-6">
        {nav && <SideNav />}
        <div className="relative w-full md:max-w-[480px]">
          <main style={{ paddingBottom: nav ? 92 : 0 }}>{children}</main>
        </div>
      </div>
      {nav && <BottomNav />}
    </div>
  )
}

export function BottomNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card md:hidden"
      style={{ borderColor: 'var(--hairline)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto flex max-w-[480px] items-center" style={{ padding: '7px 8px 9px' }}>
        {NAV.map((n) => (
          <NavItem key={n.to} {...n} />
        ))}
      </div>
    </nav>
  )
}

function SideNav() {
  return (
    <nav
      aria-label="Main"
      className="sticky top-0 hidden h-dvh flex-col items-center md:flex"
      style={{ width: 104, paddingTop: 26, gap: 4 }}
    >
      {NAV.map((n) => (
        <NavItem key={n.to} {...n} wide />
      ))}
    </nav>
  )
}

function NavItem({ to, label, icon, wide }: { to: string; label: string; icon: IconName; wide?: boolean }) {
  const { pathname } = useLocation()
  const isActive = to === '/' ? pathname === '/' : pathname.startsWith(to)
  return (
    <NavLink
      to={to}
      aria-label={label}
      className={`flex items-center justify-center ${
        isActive ? 'text-[color:var(--ember)]' : 'text-[color:var(--muted-soft)]'
      } ${wide ? 'w-full flex-row gap-2.5' : 'flex-1 flex-col'}`}
      style={wide ? { padding: '9px 12px', borderRadius: 12 } : { gap: 3, padding: '4px 0' }}
    >
      <Icon name={icon} size={20} strokeWidth={isActive ? 2 : 1.7} />
      <span style={{ fontSize: wide ? 12 : 9.5, fontWeight: isActive ? 600 : 500 }}>{label}</span>
    </NavLink>
  )
}

/** The + that replaced the FAB. Sits in a screen header rather than the nav. */
export function NewGoalButton({ tone = 'ink' }: { tone?: 'ink' | 'overlay' }) {
  const overlay = tone === 'overlay'
  return (
    <NavLink
      to="/goals/new"
      aria-label="New goal"
      className="grid shrink-0 place-items-center"
      style={{
        width: 30,
        height: 30,
        borderRadius: 11,
        background: overlay ? 'rgba(255,255,255,0.2)' : 'var(--ink)',
        color: '#fff',
      }}
    >
      <Icon name="plus" size={17} strokeWidth={2.2} />
    </NavLink>
  )
}
