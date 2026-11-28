import { Minus, TrendingDown, TrendingUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import {
  formatKg,
  formatPct,
  formatSignedKg,
  type ProgressRow,
} from '@/lib/stats'
import { cn } from '@/lib/utils'

export function describePoint(
  point: ProgressRow['first'],
  metric: ProgressRow['metric'],
) {
  if (metric === 'reps') return `${point.bestReps} reps`
  return formatKg(point.bestWeightKg)
}

function repsChange(delta: number) {
  if (delta === 0) return '0 reps'
  const sign = delta > 0 ? '+' : '−'
  return `${sign}${Math.abs(delta)} reps`
}

export function changeAmount(row: ProgressRow) {
  return row.metric === 'reps'
    ? repsChange(row.deltaReps)
    : formatSignedKg(row.deltaWeight)
}

export function changeLabel(row: ProgressRow) {
  return `${changeAmount(row)} (${formatPct(row.deltaPct)})`
}

export function ChangeCell({ row }: { row: ProgressRow }) {
  return (
    <div className="leading-tight">
      <div className="whitespace-nowrap">{changeAmount(row)}</div>
      <div className="whitespace-nowrap text-muted-foreground">
        ({formatPct(row.deltaPct)})
      </div>
    </div>
  )
}

export function TrendBadge({ trend }: { trend: ProgressRow['trend'] }) {
  if (trend === 'progress') {
    return (
      <Badge variant="success" className="gap-1">
        <TrendingUp className="size-3" />
        Progress
      </Badge>
    )
  }
  if (trend === 'regress') {
    return (
      <Badge variant="danger" className="gap-1">
        <TrendingDown className="size-3" />
        Regress
      </Badge>
    )
  }
  return (
    <Badge variant="warning" className="gap-1">
      <Minus className="size-3" />
      Same
    </Badge>
  )
}

export function TrendCallout({ row }: { row: ProgressRow }) {
  const up = row.trend === 'progress'
  const down = row.trend === 'regress'
  return (
    <div
      className={cn(
        'mb-6 flex items-center gap-3 border p-4',
        up && 'border-ok bg-ok-soft',
        down && 'border-bad bg-bad-soft',
        !up && !down && 'border-warn bg-warn-soft',
      )}
    >
      {up ? (
        <TrendingUp className="size-5 text-ok" />
      ) : down ? (
        <TrendingDown className="size-5 text-bad" />
      ) : (
        <Minus className="size-5 text-warn" />
      )}
      <div>
        <p className="text-sm font-medium">{row.exerciseName}</p>
        <p className="text-sm text-muted-foreground">
          {`${changeLabel(row)} from ${row.first.dateLabel} to ${row.last.dateLabel}.`}
        </p>
      </div>
    </div>
  )
}

export function SummaryCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: string
  hint?: string
  tone?: 'up' | 'down'
}) {
  return (
    <div className="min-w-0 px-4 py-3">
      <div className="field-label">{label}</div>
      <div
        className={cn(
          'measured mt-1 text-2xl font-medium',
          tone === 'up' && 'text-ok',
          tone === 'down' && 'text-bad',
        )}
      >
        {value}
      </div>
      {hint ? (
        <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>
      ) : null}
    </div>
  )
}

export function ChartCard({
  title,
  description,
  children,
  className,
}: {
  title: string
  description?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('panel', className)}>
      <div className="border-b border-rule px-4 py-3">
        <h2 className="text-sm font-medium">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
      <div className="p-4">{children}</div>
    </div>
  )
}
