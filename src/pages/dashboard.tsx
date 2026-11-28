import { Link } from '@tanstack/react-router'
import { ChartLine, History, LayoutList, Pencil, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { CategoryBarChart } from '@/components/progress-charts'
import {
  ChangeCell,
  ChartCard,
  describePoint,
  SummaryCard,
  TrendBadge,
} from '@/components/progress-ui'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { compareIso, formatDate, isoDaysAgo, todayIso } from '@/lib/dates'
import {
  activeProgram,
  canonicalPeId,
  PROGRAM_SETTINGS_SQL,
  ProgramSettingsMigrationError,
  programDayIds,
  uniqueStatsExercises,
} from '@/lib/program'
import { buildProgressView, formatPct, pickMovers } from '@/lib/stats'
import { useStore } from '@/lib/store'
import { isFilledSet } from '@/lib/types'

export function DashboardPage() {
  const {
    programs,
    sessions,
    sessionSets,
    exercises,
    programDays,
    programExercises,
    todaySession,
    sessionDay,
    setMoverPeIds,
  } = useStore()
  const session = todaySession()
  const day = session ? sessionDay(session) : undefined
  const program = activeProgram(programs)
  const todayProgram = programs.find((p) => p.id === day?.programId) ?? program
  const [moversOpen, setMoversOpen] = useState(false)
  const [draftMovers, setDraftMovers] = useState<string[]>([])
  const [programSqlOpen, setProgramSqlOpen] = useState(false)

  const view = useMemo(
    () =>
      buildProgressView({
        sessions,
        sessionSets,
        exercises,
        programDays,
        programExercises,
        filters: {
          from: isoDaysAgo(90),
          to: todayIso(),
          dayIds: [],
          exerciseId: 'all',
          programId: program?.id,
        },
      }),
    [
      sessions,
      sessionSets,
      exercises,
      programDays,
      programExercises,
      program?.id,
    ],
  )

  const prior = useMemo(
    () =>
      buildProgressView({
        sessions,
        sessionSets,
        exercises,
        programDays,
        programExercises,
        filters: {
          from: isoDaysAgo(180),
          to: isoDaysAgo(91),
          dayIds: [],
          exerciseId: 'all',
          programId: program?.id,
        },
      }),
    [
      sessions,
      sessionSets,
      exercises,
      programDays,
      programExercises,
      program?.id,
    ],
  )

  const volumeRows = view.volumeSeries.map((point) => ({
    label: point.dateLabel,
    value: Math.round(point.volume),
  }))
  const topMovers = pickMovers(
    program?.moverPeIds ?? [],
    programExercises,
    view.movers,
  )
  const moverOptions = uniqueStatsExercises(
    program?.id,
    programDays,
    programExercises,
    exercises,
  )
  const activeDayIds = useMemo(
    () => new Set(programDayIds(program?.id, programDays)),
    [program?.id, programDays],
  )
  const todaySets = session
    ? sessionSets.filter((set) => set.sessionId === session.id)
    : []
  const loggedSets = todaySets.filter((set) => set.reps != null).length
  const volumeDelta =
    prior.totalVolume > 0
      ? (view.totalVolume - prior.totalVolume) / prior.totalVolume
      : 0
  const recentSessions = useMemo(() => {
    const withSets = sessions.filter((row) => {
      if (row.programDayId == null || !activeDayIds.has(row.programDayId)) {
        return false
      }
      return sessionSets.some(
        (set) => set.sessionId === row.id && isFilledSet(set),
      )
    })
    return [...withSets]
      .sort((a, b) => {
        const byDate = compareIso(b.performedOn, a.performedOn)
        return byDate !== 0 ? byDate : a.id.localeCompare(b.id)
      })
      .slice(0, 4)
  }, [sessions, sessionSets, activeDayIds])

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={
          program
            ? `Last 90 days of ${program.name}, and today’s session.`
            : 'Last 90 days of training, and today’s session.'
        }
      />

      <div className="panel">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule px-4 py-4">
          <div>
            <p className="field-label">Today</p>
            <p className="measured mt-1 text-sm text-cool">
              {formatDate(todayIso())}
            </p>
            <h2 className="mt-1 text-xl font-medium">
              {session
                ? `${todayProgram?.name ?? 'Session'}${day ? `, ${day.name}` : ''}`
                : 'No session yet'}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {session ? (
                <span className="measured">
                  {loggedSets} of {todaySets.length} sets logged
                </span>
              ) : (
                <span>Pick a program day and start logging.</span>
              )}
            </p>
          </div>
          <Button asChild>
            <Link to="/today">
              {session
                ? session.status === 'done'
                  ? 'Edit session'
                  : 'Continue session'
                : 'Start session'}
            </Link>
          </Button>
        </div>

        <dl className="grid grid-cols-2 divide-x divide-y divide-border min-[60rem]:grid-cols-4 min-[60rem]:divide-y-0">
          <SummaryCard
            label="Sessions"
            value={String(view.sessionCount)}
            hint={
              view.sessionCount > 0
                ? `~${(view.sessionCount / (90 / 7)).toFixed(0)} per week`
                : undefined
            }
          />
          <SummaryCard
            label="Volume (kg)"
            value={
              view.totalVolume === 0
                ? '0'
                : Math.round(view.totalVolume).toLocaleString('en-GB')
            }
            hint={
              prior.totalVolume > 0
                ? `${formatPct(volumeDelta * 100)} vs prior 90 days`
                : undefined
            }
          />
          <SummaryCard
            label="Progressing"
            value={String(view.progressing)}
            hint="lifts trending up"
            tone="up"
          />
          <SummaryCard
            label="Regressing"
            value={String(view.regressing)}
            hint="lifts trending down"
            tone="down"
          />
        </dl>
      </div>

      <div className="mt-4 grid gap-4 min-[60rem]:grid-cols-2">
        <ChartCard title="Session volume (kg), last 90 days">
          <CategoryBarChart
            rows={volumeRows}
            ariaLabel="Session volume over the last 90 days"
            yLabel="Volume (kg)"
          />
        </ChartCard>
        <div className="panel">
          <div className="flex items-start justify-between gap-2 border-b border-rule px-4 py-3">
            <div>
              <h2 className="text-sm font-medium">Top movers</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Up to 4 lifts from {program?.name ?? 'the active program'}.
              </p>
            </div>
            <Button
              size="icon"
              variant="ghost"
              className="size-9 text-primary hover:bg-primary-soft hover:text-primary"
              disabled={!program || moverOptions.length === 0}
              onClick={() => {
                setDraftMovers(
                  [
                    ...new Set(
                      (program?.moverPeIds ?? []).map((id) =>
                        canonicalPeId(programExercises, id),
                      ),
                    ),
                  ]
                    .filter((id) =>
                      moverOptions.some((option) => option.id === id),
                    )
                    .slice(0, 4),
                )
                setMoversOpen(true)
              }}
            >
              <Pencil className="size-3.5" />
            </Button>
          </div>
          {topMovers.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              {program?.moverPeIds.length
                ? 'Log at least two sessions of the selected lifts to see progress.'
                : 'Log at least two sessions to see progress.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="ledger">
                <thead>
                  <tr className="border-b border-rule text-left">
                    <th className="field-label px-4 py-2 font-medium">
                      Exercise
                    </th>
                    <th className="field-label px-3 py-2 font-medium">First</th>
                    <th className="field-label px-3 py-2 font-medium">Last</th>
                    <th className="field-label px-3 py-2 font-medium">
                      Change
                    </th>
                    <th className="field-label px-3 py-2 font-medium">Trend</th>
                  </tr>
                </thead>
                <tbody>
                  {topMovers.map((row) => (
                    <tr key={row.exerciseId} className="border-t border-rule">
                      <td className="min-w-0 px-4 py-2 align-middle font-medium">
                        <span className="line-clamp-2" title={row.exerciseName}>
                          {row.exerciseName}
                        </span>
                      </td>
                      <td className="measured px-3 py-2 align-middle whitespace-nowrap text-muted-foreground">
                        {describePoint(row.first, row.metric)}
                      </td>
                      <td className="measured px-3 py-2 align-middle whitespace-nowrap text-muted-foreground">
                        {describePoint(row.last, row.metric)}
                      </td>
                      <td className="measured px-3 py-2 align-middle">
                        <ChangeCell row={row} />
                      </td>
                      <td className="px-3 py-2 align-middle">
                        <TrendBadge trend={row.trend} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <nav className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {(
          [
            { to: '/programs', label: 'Programs', icon: LayoutList },
            { to: '/history', label: 'History', icon: History },
            { to: '/charts', label: 'Charts', icon: ChartLine },
            { to: '/import', label: 'Import', icon: Upload },
          ] as const
        ).map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="inline-flex min-h-11 items-center gap-2 text-foreground underline-offset-4 hover:underline"
          >
            <item.icon className="size-4 text-cool" />
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="panel mt-4">
        <div className="flex items-center justify-between border-b border-rule px-4 py-3">
          <h2 className="text-sm font-medium">Recent trainings</h2>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-9 text-primary"
          >
            <Link to="/history">All history</Link>
          </Button>
        </div>
        {recentSessions.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Finish a session to see it here.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {recentSessions.map((row) => {
              const rowDay = sessionDay(row)
              const setCount = sessionSets.filter(
                (set) => set.sessionId === row.id && isFilledSet(set),
              ).length
              return (
                <Link
                  key={row.id}
                  to="/history/$sessionId"
                  params={{ sessionId: row.id }}
                  className="flex min-h-11 items-center gap-4 px-4 py-2.5 hover:bg-paper-3"
                >
                  <span className="measured w-36 text-sm font-medium">
                    {formatDate(row.performedOn)}
                  </span>
                  <span className="measured flex-1 text-sm text-muted-foreground">
                    {rowDay?.name ?? 'Session'}, {setCount} sets
                  </span>
                </Link>
              )
            })}
          </div>
        )}
      </div>

      <Dialog open={moversOpen} onOpenChange={setMoversOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Visible movers</DialogTitle>
            <DialogDescription>
              Pick up to 4 lifts from {program?.name ?? 'the active program'}.
              Leave none selected to show the biggest movers automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-80 space-y-2 overflow-auto">
            {moverOptions.map((option) => {
              const checked = draftMovers.includes(option.id)
              const full = !checked && draftMovers.length >= 4
              return (
                <label
                  key={option.id}
                  htmlFor={`mover-${option.id}`}
                  className="flex items-center gap-2 text-sm"
                >
                  <Checkbox
                    id={`mover-${option.id}`}
                    checked={checked}
                    disabled={full}
                    onCheckedChange={(value) => {
                      setDraftMovers((current) => {
                        if (value === true) {
                          return current.includes(option.id)
                            ? current
                            : [...current, option.id].slice(0, 4)
                        }
                        return current.filter((id) => id !== option.id)
                      })
                    }}
                  />
                  <span className="min-w-0 truncate">{option.label}</span>
                </label>
              )
            })}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setMoversOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!program) return
                void setMoverPeIds(program.id, draftMovers)
                  .then(() => setMoversOpen(false))
                  .catch((error) => {
                    if (error instanceof ProgramSettingsMigrationError) {
                      setMoversOpen(false)
                      setProgramSqlOpen(true)
                      return
                    }
                    toast.error('Could not save', {
                      description:
                        error instanceof Error ? error.message : 'Try again.',
                    })
                  })
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={programSqlOpen} onOpenChange={setProgramSqlOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add program settings columns</DialogTitle>
            <DialogDescription>
              Paste this in the Supabase SQL Editor, run it, then try again.
            </DialogDescription>
          </DialogHeader>
          <pre className="max-h-48 overflow-auto rounded-md border bg-muted px-3 py-2 text-xs">
            {PROGRAM_SETTINGS_SQL}
          </pre>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(PROGRAM_SETTINGS_SQL)
                toast.success('SQL copied')
              }}
            >
              Copy SQL
            </Button>
            <Button type="button" onClick={() => setProgramSqlOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
