import type { ReactNode } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  CalendarDays,
  ChartLine,
  History,
  LayoutDashboard,
  ListTree,
  LogOut,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth'
import { formatDate, todayIso } from '@/lib/dates'

const nav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/today', label: 'Today', icon: CalendarDays },
  { to: '/programs', label: 'Programs', icon: ListTree },
  { to: '/history', label: 'History', icon: History },
  { to: '/charts', label: 'Charts', icon: ChartLine },
  { to: '/import', label: 'Import', icon: Upload },
] as const

export function AppShell({ children }: { children: ReactNode }) {
  const { username, signOut } = useAuth()
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  return (
    <div className="flex min-h-svh bg-background text-foreground">
      <aside className="sticky top-0 hidden h-svh w-52 shrink-0 flex-col border-r border-sidebar-border bg-sidebar min-[60rem]:flex">
        <div className="flex h-14 items-center px-4">
          <Link
            to="/dashboard"
            aria-label="Personal Trainer home"
            className="text-sm font-medium text-foreground"
          >
            Personal Trainer
          </Link>
        </div>
        <nav className="flex flex-col gap-0.5 px-2 py-2">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex min-h-11 items-center gap-2.5 rounded-[var(--radius-pill)] px-2.5 text-sm text-sidebar-foreground transition-[color,background-color] duration-[var(--dur-micro)] ease-[var(--ease-out)] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              activeProps={{
                className:
                  'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
              }}
            >
              <item.icon className="size-4 shrink-0" />
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-16 min-[60rem]:pb-0">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background px-4 min-[60rem]:px-6">
          <span className="measured text-sm text-muted-foreground">
            {formatDate(todayIso())}
          </span>
          <div className="ml-auto flex items-center gap-2">
            {username ? (
              <span className="hidden text-sm text-muted-foreground sm:inline">
                @{username}
              </span>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void signOut()}
            >
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 pt-6 pb-24 min-[60rem]:px-8 min-[60rem]:pb-10">
          <div key={pathname}>{children}</div>
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-border bg-paper-2 min-[60rem]:hidden">
        {nav.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="flex min-h-11 flex-col items-center justify-center gap-1 py-2 text-xs text-muted-foreground"
            activeProps={{ className: 'font-medium text-primary' }}
          >
            <item.icon className="size-5" />
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
