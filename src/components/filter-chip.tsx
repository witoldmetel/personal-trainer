import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function FilterChip({
  active,
  children,
  onClick,
}: {
  active: boolean
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-9 min-h-9 cursor-pointer items-center rounded-[var(--radius-pill)] border px-3 text-sm font-medium transition-[color,background-color,border-color] duration-[var(--dur-micro)] ease-[var(--ease-out)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        active
          ? 'border-primary bg-primary-soft text-primary'
          : 'border-border bg-paper-2 text-foreground hover:bg-paper-3',
      )}
    >
      {children}
    </button>
  )
}
