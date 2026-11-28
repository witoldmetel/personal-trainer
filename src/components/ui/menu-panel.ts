import { cn } from 'cn'

const PANEL =
  'z-[var(--z-dropdown)] overflow-x-hidden overflow-y-auto rounded-[var(--radius-card)] bg-popover text-popover-foreground shadow-[var(--shadow-card)] ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95'

export function menuPanelClass(
  availableHeightVar: string,
  className?: string,
) {
  return cn(
    PANEL,
    `max-h-[min(20rem,var(${availableHeightVar}))]`,
    className,
  )
}
