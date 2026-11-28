import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AppSelect } from '@/components/app-select'
import { FilterChip } from '@/components/filter-chip'
import { MotionRow } from '@/components/motion-ui'
import { PageHeader } from '@/components/page-header'
import { SetLogger } from '@/components/set-logger'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  compareIso,
  formatDate,
  isIsoInRange,
  isoDaysAgo,
  todayIso,
} from '@/lib/dates'
import {
  activeProgram,
  programDayIds,
  statsKeyForSet,
  uniqueStatsExercises,
} from '@/lib/program'
import { useStore } from '@/lib/store'
import { isFilledSet, type Session } from '@/lib/types'

const PAGE_SIZE = 15

type RangePreset = '30' | '90' | 'all' | 'custom'

export function HistoryPage({ sessionId }: { sessionId?: string }) {
  const navigate = useNavigate()
  const {
    sessions,
    sessionSets,
    sessionDay,
    removeSession,
    exercises,
    programDays,
    programExercises,
    programs,
  } = useStore()
  const program = activeProgram(programs)
  const [pending, setPending] = useState<Session | null>(null)
  const [preset, setPreset] = useState<RangePreset>('all')
  const [from, setFrom] = useState(() =>
    sessions.reduce(
      (min, session) =>
        compareIso(session.performedOn, min) < 0 ? session.performedOn : min,
      todayIso(),
    ),
  )
  const [to, setTo] = useState(todayIso())
  const [dayIds, setDayIds] = useState<string[]>([])
  const [exerciseId, setExerciseId] = useState('all')
  const [page, setPage] = useState(1)
  const filterKey = `${from}|${to}|${dayIds.join(',')}|${exerciseId}`
  const [pageFilterKey, setPageFilterKey] = useState(filterKey)
  if (pageFilterKey !== filterKey) {
    setPageFilterKey(filterKey)
    setPage(1)
  }

  const earliest = sessions.reduce(
    (min, session) =>
      compareIso(session.performedOn, min) < 0 ? session.performedOn : min,
    todayIso(),
  )

  function applyPreset(next: RangePreset) {
    setPreset(next)
    setTo(todayIso())
    if (next === '30') setFrom(isoDaysAgo(30))
    if (next === '90') setFrom(isoDaysAgo(90))
    if (next === 'all') setFrom(earliest)
  }

  const days = useMemo(
    () =>
      programDays
        .filter((day) => day.programId === program?.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [programDays, program?.id],
  )
  const allowedDays = useMemo(
    () =>
      new Set(
        dayIds.length > 0 ? dayIds : programDayIds(program?.id, programDays),
      ),
    [dayIds, program?.id, programDays],
  )

  const exerciseOptions = useMemo(
    () =>
      uniqueStatsExercises(
        program?.id,
        programDays,
        programExercises,
        exercises,
        dayIds,
      ),
    [program?.id, programDays, programExercises, exercises, dayIds],
  )

  const filtered = useMemo(() => {
    const sessionsById = new Map(
      sessions.map((session) => [session.id, session]),
    )
    const exerciseSessionIds =
      exerciseId === 'all'
        ? null
        : new Set(
            sessionSets
              .filter((set) => {
                const session = sessionsById.get(set.sessionId)
                if (!session) return false
                return (
                  statsKeyForSet(
                    session.programDayId,
                    set.exerciseId,
                    programExercises,
                  ) === exerciseId
                )
              })
              .map((set) => set.sessionId),
          )
    return [...sessions]
      .filter((session) => {
        if (
          !sessionSets.some(
            (set) => set.sessionId === session.id && isFilledSet(set),
          )
        ) {
          return false
        }
        if (!isIsoInRange(session.performedOn, from, to)) return false
        if (
          session.programDayId == null ||
          !allowedDays.has(session.programDayId)
        ) {
          return false
        }
        if (exerciseSessionIds && !exerciseSessionIds.has(session.id)) {
          return false
        }
        return true
      })
      .sort((a, b) => {
        const byDate = compareIso(b.performedOn, a.performedOn)
        return byDate !== 0 ? byDate : a.id.localeCompare(b.id)
      })
  }, [
    sessions,
    sessionSets,
    from,
    to,
    allowedDays,
    exerciseId,
    programExercises,
  ])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  function toggleDay(id: string) {
    setDayIds((current) =>
      current.includes(id) ? current.filter((d) => d !== id) : [...current, id],
    )
    setExerciseId('all')
  }

  function confirmDelete() {
    if (!pending) return
    const id = pending.id
    const day = sessionDay(pending)
    const description = `${formatDate(pending.performedOn)}, ${day?.name ?? 'Session'}`
    const leave = sessionId === id
    setPending(null)
    if (leave) void navigate({ to: '/history', replace: true })
    removeSession(id)
    toast.success('Day removed', { description })
  }

  const deleteDialog = (
    <Dialog
      open={pending != null}
      onOpenChange={(open) => {
        if (!open) setPending(null)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete this day?</DialogTitle>
          <DialogDescription>
            {pending
              ? `Removes ${formatDate(pending.performedOn)}, ${sessionDay(pending)?.name ?? 'Session'} and its sets. Other days stay.`
              : null}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setPending(null)}
          >
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={confirmDelete}>
            Delete day
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  if (sessionId) {
    return (
      <>
        <HistoryDetail
          sessionId={sessionId}
          onDelete={(session) => setPending(session)}
        />
        {deleteDialog}
      </>
    )
  }

  if (sessions.length === 0) {
    return (
      <div>
        <PageHeader
          title="History"
          subtitle={
            program
              ? `Sessions from ${program.name}.`
              : 'Every session you’ve logged or imported.'
          }
        />
        <div className="panel px-4 py-10 text-center">
          <p className="text-sm font-medium">No sessions yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Import your Excel file or finish a session.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/import">Import</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/today">Today</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const fromIndex = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const toIndex = Math.min(safePage * PAGE_SIZE, filtered.length)

  return (
    <div>
      <PageHeader
        title="History"
        subtitle={
          program
            ? `Sessions from ${program.name}.`
            : 'Every session you’ve logged or imported.'
        }
      />

      <div className="panel mb-6 flex flex-wrap items-start gap-x-6 gap-y-4 p-4 sm:flex-nowrap">
        <div>
          <div className="field-label mb-2">Range</div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['30', 'Last 30'],
                ['90', 'Last 90'],
                ['all', 'All history'],
              ] as const
            ).map(([id, label]) => (
              <FilterChip
                key={id}
                active={preset === id}
                onClick={() => applyPreset(id)}
              >
                {label}
              </FilterChip>
            ))}
          </div>
        </div>
        <div>
          <div className="field-label mb-2">From to</div>
          <div className="flex items-center gap-1.5">
            <Input
              type="date"
              value={from}
              max={to}
              className="h-9 w-36 measured"
              onChange={(e) => {
                setPreset('custom')
                setFrom(e.target.value)
              }}
            />
            <span className="text-muted-foreground">to</span>
            <Input
              type="date"
              value={to}
              min={from}
              max={todayIso()}
              className="h-9 w-36 measured"
              onChange={(e) => {
                setPreset('custom')
                setTo(e.target.value)
              }}
            />
          </div>
        </div>
        <div>
          <div className="field-label mb-2">Program days</div>
          <div className="flex flex-wrap gap-1.5">
            {days.map((day) => (
              <FilterChip
                key={day.id}
                active={dayIds.includes(day.id)}
                onClick={() => toggleDay(day.id)}
              >
                {day.name}
              </FilterChip>
            ))}
          </div>
        </div>
        <div className="shrink-0">
          <div className="field-label mb-2">Exercise</div>
          <AppSelect
            value={exerciseId}
            onValueChange={setExerciseId}
            triggerClassName="w-48"
            options={[
              { value: 'all', label: 'All exercises' },
              ...exerciseOptions.map((exercise) => ({
                value: exercise.id,
                label: exercise.label,
              })),
            ]}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="panel px-4 py-6 text-center text-sm text-muted-foreground">
          No sessions match these filters.
        </p>
      ) : (
        <div className="panel">
          <div className="divide-y divide-border">
            {paged.map((session, index) => {
              const day = sessionDay(session)
              const setCount = sessionSets.filter(
                (set) => set.sessionId === session.id && isFilledSet(set),
              ).length
              return (
                <MotionRow
                  key={session.id}
                  index={index}
                  className="group flex min-h-11 items-center gap-4 px-4 py-2.5 hover:bg-paper-3"
                >
                  <Link
                    to="/history/$sessionId"
                    params={{ sessionId: session.id }}
                    className="flex flex-1 items-center gap-4"
                  >
                    <span className="measured w-36 text-sm font-medium">
                      {formatDate(session.performedOn)}
                    </span>
                    <span className="measured flex-1 text-sm text-muted-foreground">
                      {day?.name ?? 'Session'}, {setCount} sets
                    </span>
                  </Link>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9 text-destructive hover:bg-bad-soft hover:text-destructive"
                    aria-label={`Delete ${formatDate(session.performedOn)}`}
                    onClick={() => setPending(session)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </MotionRow>
              )
            })}
          </div>
          <div className="flex items-center justify-between border-t border-rule px-4 py-2.5 text-sm">
            <span className="measured text-muted-foreground">
              {fromIndex} to {toIndex} of {filtered.length}
            </span>
            {pageCount > 1 ? (
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage >= pageCount}
                  onClick={() =>
                    setPage((current) => Math.min(pageCount, current + 1))
                  }
                >
                  Next
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      )}
      {deleteDialog}
    </div>
  )
}

function HistoryDetail({
  sessionId,
  onDelete,
}: {
  sessionId: string
  onDelete: (session: Session) => void
}) {
  const { sessions, sessionDay, updateSessionDate } = useStore()
  const session = sessions.find((s) => s.id === sessionId)

  if (!session) {
    return (
      <div>
        <p className="text-sm text-muted-foreground">Session not found.</p>
        <Button asChild variant="outline" className="mt-3">
          <Link to="/history">Back to history</Link>
        </Button>
      </div>
    )
  }

  const day = sessionDay(session)

  return (
    <div>
      <Button
        asChild
        variant="ghost"
        size="sm"
        className="-ml-2 mb-2 text-muted-foreground"
      >
        <Link to="/history">
          <ArrowLeft className="size-4" />
          All sessions
        </Link>
      </Button>
      <PageHeader
        title={day?.name ?? 'Session'}
        subtitle="Edits save to this session."
        actions={
          <>
            <Input
              type="date"
              value={session.performedOn}
              max={todayIso()}
              className="h-9 w-36 measured"
              onChange={(e) => {
                if (e.target.value)
                  updateSessionDate(session.id, e.target.value)
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-destructive hover:bg-bad-soft hover:text-destructive"
              onClick={() => onDelete(session)}
            >
              <Trash2 className="size-4" />
              Delete
            </Button>
          </>
        }
      />
      <SetLogger sessionId={session.id} />
    </div>
  )
}
