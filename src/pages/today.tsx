import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { toast } from 'sonner'
import { Check, Play, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { SetLogger } from '@/components/set-logger'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatDate, todayIso } from '@/lib/dates'
import { activeProgram } from '@/lib/program'
import { weekdayShort } from '@/lib/schedule'
import { useStore } from '@/lib/store'
import { isFilledSet } from '@/lib/types'

export function TodayPage() {
  const {
    programs,
    programDays,
    todaySession,
    sessionDay,
    sessionSets,
    startSession,
    markSessionDone,
    removeSession,
    updateSessionDate,
  } = useStore()
  const session = todaySession()
  const program = activeProgram(programs)
  const [dayId, setDayId] = useState(
    programDays.find((day) => day.programId === program?.id)?.id ?? '',
  )
  const [confirmRemove, setConfirmRemove] = useState(false)

  if (programs.length === 0) {
    return (
      <div className="max-w-md py-10">
        <h1 className="text-2xl font-medium">Create a program first</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Create a program to lock your split, then start today’s session.
        </p>
        <Button asChild className="mt-4">
          <Link to="/programs">Go to Programs</Link>
        </Button>
      </div>
    )
  }

  if (!session) {
    const days = programDays
      .filter((d) => d.programId === program?.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
    const selectedDayId = days.some((day) => day.id === dayId)
      ? dayId
      : (days[0]?.id ?? '')

    return (
      <div>
        <PageHeader title="Today" subtitle={formatDate(todayIso())} />
        <div className="panel max-w-md p-5">
          <h2 className="text-base font-medium">Start today’s session</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {days.length === 0
              ? `Add a day to ${program?.name ?? 'your program'} first.`
              : `Pick a day from ${program?.name ?? 'your program'}.`}
          </p>
          {days.length > 0 ? (
            <>
              <label className="field-label mt-5 block" htmlFor="today-day">
                Program day
              </label>
              <select
                id="today-day"
                className="mt-2 h-9 w-full rounded-[var(--radius-pill)] border border-input bg-paper-3 px-2 text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring"
                value={selectedDayId}
                onChange={(e) => setDayId(e.target.value)}
              >
                {days.map((day) => (
                  <option key={day.id} value={day.id}>
                    {day.name}
                    {weekdayShort(day.weekday)
                      ? `, ${weekdayShort(day.weekday)}`
                      : ''}
                  </option>
                ))}
              </select>
              <Button
                className="mt-4 w-full"
                disabled={!selectedDayId}
                onClick={() => {
                  if (selectedDayId) startSession(selectedDayId)
                }}
              >
                <Play className="size-4" />
                Start session
              </Button>
            </>
          ) : (
            <Button asChild className="mt-4 w-full">
              <Link to="/programs">Go to Programs</Link>
            </Button>
          )}
        </div>
      </div>
    )
  }

  const day = sessionDay(session)
  const sessionId = session.id
  const performedOn = session.performedOn
  const hasFilledSet = sessionSets.some(
    (set) => set.sessionId === session.id && isFilledSet(set),
  )

  function confirmDelete() {
    const description = `${formatDate(performedOn)}, ${day?.name ?? 'Session'}`
    removeSession(sessionId)
    setConfirmRemove(false)
    toast.success('Session removed', { description })
  }

  return (
    <div>
      <PageHeader
        title={day?.name ?? 'Session'}
        subtitle="Tab between cells. Enter moves down."
        actions={
          <>
            <Input
              type="date"
              value={session.performedOn}
              max={todayIso()}
              className="h-9 w-36 measured"
              onChange={(e) => {
                if (e.target.value) updateSessionDate(session.id, e.target.value)
              }}
            />
            {session.status === 'in_progress' ? (
              <Button
                disabled={!hasFilledSet}
                onClick={() => {
                  if (!hasFilledSet) return
                  markSessionDone(session.id)
                  toast.success('Session saved', {
                    description: 'It’s in History. You can still edit or remove it here.',
                  })
                }}
              >
                <Check className="size-4" />
                Mark done
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className="text-destructive hover:bg-bad-soft hover:text-destructive"
              onClick={() => setConfirmRemove(true)}
            >
              <Trash2 className="size-4" />
              Delete
            </Button>
          </>
        }
      />
      <SetLogger sessionId={session.id} />
      <Dialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this session?</DialogTitle>
            <DialogDescription>
              Removes {formatDate(session.performedOn)}, {day?.name ?? 'Session'} and
              its sets. You can start today’s session again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmRemove(false)}
            >
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={confirmDelete}>
              Delete session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
