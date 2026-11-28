import { useForm } from '@tanstack/react-form'
import {
  ArrowDown,
  ArrowUp,
  Download,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { Reorder, useDragControls, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { FadeIn, MotionRow } from '@/components/motion-ui'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { buildProgramExport, downloadProgramExport } from '@/lib/export-file'
import {
  activeProgram,
  canonicalPeId,
  PROGRAM_SETTINGS_SQL,
  ProgramSettingsMigrationError,
  peSlotLabel,
  programExercisesFor,
  sameAsGroup,
} from '@/lib/program'
import {
  parseIsoWeekday,
  previewWeekdayHistory,
  WEEKDAY_MIGRATION_SQL,
  WEEKDAYS,
  WeekdayMigrationError,
  weekdayLabel,
  weekdayShort,
} from '@/lib/schedule'
import { useStore } from '@/lib/store'
import type { Exercise, ProgramDay, ProgramExercise } from '@/lib/types'
import { cn } from '@/lib/utils'

const editIconClass =
  'size-9 text-primary hover:bg-primary-soft hover:text-primary'
const deleteIconClass =
  'size-9 text-destructive hover:bg-bad-soft hover:text-destructive'

type DialogKind =
  | { type: 'program' }
  | { type: 'edit-program'; id: string; name: string }
  | { type: 'day' }
  | { type: 'edit-day'; id: string; name: string }
  | { type: 'exercise' }
  | {
      type: 'rename'
      exerciseId: string
      name: string
      peId: string
      sets: number
      reps: number
      usesWeight: boolean
    }

type ConfirmKind =
  | { type: 'program'; id: string; name: string }
  | { type: 'day'; id: string; name: string }

export function ProgramsPage() {
  const {
    programs,
    programDays,
    exercises,
    programExercises,
    addProgram,
    renameProgram,
    removeProgram,
    setActiveProgram,
    setProgramExerciseSameAs,
    sessions,
    sessionSets,
    addDay,
    renameDay,
    setDayWeekday,
    applyProgramWeekdays,
    removeDay,
    addExerciseToDay,
    renameExercise,
    removeProgramExercise,
    moveProgramExercise,
    reorderProgramExercises,
    updateProgramExerciseTargets,
  } = useStore()
  const current = activeProgram(programs)
  const [programId, setProgramId] = useState(current?.id ?? '')
  const [dayId, setDayId] = useState(
    programDays.find((d) => d.programId === (current?.id ?? ''))?.id ?? '',
  )
  const [dialog, setDialog] = useState<DialogKind | null>(null)
  const [confirm, setConfirm] = useState<ConfirmKind | null>(null)
  const [applyOpen, setApplyOpen] = useState(false)
  const [migrationOpen, setMigrationOpen] = useState(false)
  const [programSqlOpen, setProgramSqlOpen] = useState(false)

  const days = useMemo(
    () =>
      programDays
        .filter((d) => d.programId === programId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [programDays, programId],
  )
  const dayExercises = useMemo(
    () =>
      programExercises
        .filter((pe) => pe.programDayId === dayId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [programExercises, dayId],
  )

  const selectedProgram = programs.find((p) => p.id === programId)
  const selectedDay = days.find((d) => d.id === dayId)
  const programPe = useMemo(
    () => programExercisesFor(programId, programDays, programExercises),
    [programId, programDays, programExercises],
  )

  function handleProgramSettingsError(error: unknown) {
    if (error instanceof ProgramSettingsMigrationError) {
      setProgramSqlOpen(true)
      return
    }
    toast.error('Could not save', {
      description: error instanceof Error ? error.message : 'Try again.',
    })
  }
  const weekdayPreview = useMemo(
    () => previewWeekdayHistory(sessions, days),
    [sessions, days],
  )
  const weekdaySummary = days
    .filter((day) => day.weekday != null)
    .map((day) => `${day.name} on ${weekdayLabel(day.weekday)}`)
    .join(', ')

  return (
    <div>
      <PageHeader
        title="Programs"
        subtitle="Your split days and the lifts in each, in order."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!programId}
            onClick={() => {
              const built = buildProgramExport(
                {
                  programs,
                  programDays,
                  exercises,
                  programExercises,
                  sessions,
                  sessionSets,
                },
                programId,
              )
              if (!built || built.rows.length === 0) {
                toast.error('Nothing to export', {
                  description: 'Add a day and at least one lift first.',
                })
                return
              }
              downloadProgramExport(built)
              toast.success('Spreadsheet downloaded', {
                description: `${built.planCount} plan rows, ${built.historyCount} logged sets.`,
              })
            }}
          >
            <Download className="size-3.5" />
            Export
          </Button>
        }
      />

      {programs.length === 0 ? (
        <div className="panel max-w-md p-6">
          <p className="text-sm text-muted-foreground">
            Create a program to lock your split, then start today’s session.
          </p>
          <Button
            size="sm"
            className="mt-4"
            onClick={() => setDialog({ type: 'program' })}
          >
            <Plus className="size-3.5" />
            Add program
          </Button>
        </div>
      ) : (
        <div className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-rule bg-rule min-[60rem]:grid-cols-[1fr_1fr_1.6fr]">
          <section className="flex flex-col bg-paper-2">
            <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
              <span className="field-label">Programs</span>
              <Button
                size="sm"
                variant="ghost"
                className="h-9 text-primary"
                onClick={() => setDialog({ type: 'program' })}
              >
                <Plus className="size-3.5" />
                Add program
              </Button>
            </div>
            <div className="flex-1 p-1.5">
              {programs.map((program, index) => (
                <MotionRow
                  key={program.id}
                  index={index}
                  className={cn(
                    'group flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm',
                    program.id === programId
                      ? 'bg-accent-soft font-medium text-primary'
                      : 'hover:bg-paper-3',
                  )}
                  onClick={() => {
                    setProgramId(program.id)
                    const first = programDays
                      .filter((d) => d.programId === program.id)
                      .sort((a, b) => a.sortOrder - b.sortOrder)[0]
                    setDayId(first?.id ?? '')
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate">{program.name}</span>
                      {program.isActive ||
                      (!programs.some((item) => item.isActive) &&
                        program.id === current?.id) ? (
                        <Badge variant="success">Active</Badge>
                      ) : null}
                    </div>
                    <div className="text-xs font-normal text-muted-foreground num">
                      {
                        programDays.filter((d) => d.programId === program.id)
                          .length
                      }{' '}
                      days
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 text-muted-foreground">
                    {!program.isActive && programs.length > 1 ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-primary"
                        onClick={(event) => {
                          event.stopPropagation()
                          void setActiveProgram(program.id).catch(
                            handleProgramSettingsError,
                          )
                        }}
                      >
                        Set active
                      </Button>
                    ) : null}
                    <Button
                      size="icon"
                      variant="ghost"
                      className={editIconClass}
                      onClick={(event) => {
                        event.stopPropagation()
                        setDialog({
                          type: 'edit-program',
                          id: program.id,
                          name: program.name,
                        })
                      }}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className={deleteIconClass}
                      onClick={(event) => {
                        event.stopPropagation()
                        setConfirm({
                          type: 'program',
                          id: program.id,
                          name: program.name,
                        })
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </MotionRow>
              ))}
            </div>
          </section>

          <section className="flex flex-col bg-paper-2">
            <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
              <span className="field-label">
                Days{selectedProgram ? `, ${selectedProgram.name}` : ''}
              </span>
              <Button
                size="sm"
                variant="ghost"
                className="h-9 text-primary"
                disabled={!programId}
                onClick={() => setDialog({ type: 'day' })}
              >
                <Plus className="size-3.5" />
                Add day
              </Button>
            </div>
            <div className="flex-1 p-1.5">
              {days.length === 0 ? (
                <p className="px-3 py-6 text-sm text-muted-foreground">
                  Add a day to this program.
                </p>
              ) : (
                days.map((day, index) => (
                  <MotionRow
                    key={day.id}
                    index={index}
                    className={cn(
                      'group flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm',
                      day.id === dayId
                        ? 'bg-accent-soft font-medium text-primary'
                        : 'hover:bg-paper-3',
                    )}
                    onClick={() => setDayId(day.id)}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="mr-2 text-xs text-muted-foreground num">
                        {index + 1}
                      </span>
                      {day.name}
                      {weekdayShort(day.weekday) ? (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          {weekdayShort(day.weekday)}
                        </span>
                      ) : null}
                      <span className="ml-2 text-xs font-normal text-muted-foreground num">
                        {
                          programExercises.filter(
                            (pe) => pe.programDayId === day.id,
                          ).length
                        }{' '}
                        lifts
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 text-muted-foreground">
                      <Button
                        size="icon"
                        variant="ghost"
                        className={editIconClass}
                        onClick={(event) => {
                          event.stopPropagation()
                          setDialog({
                            type: 'edit-day',
                            id: day.id,
                            name: day.name,
                          })
                        }}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className={deleteIconClass}
                        onClick={(event) => {
                          event.stopPropagation()
                          setConfirm({
                            type: 'day',
                            id: day.id,
                            name: day.name,
                          })
                        }}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </MotionRow>
                ))
              )}
            </div>
          </section>

          <section className="flex flex-col bg-paper-2">
            <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
              <span className="field-label">
                Exercises{selectedDay ? `, ${selectedDay.name}` : ''}
              </span>
              <Button
                size="sm"
                variant="ghost"
                className="h-9 text-primary"
                disabled={!dayId}
                onClick={() => setDialog({ type: 'exercise' })}
              >
                <Plus className="size-3.5" />
                Add exercise
              </Button>
            </div>
            {dayExercises.length === 0 ? (
              <p className="px-3 py-6 text-sm text-muted-foreground">
                Add exercises with a sets × reps target.
              </p>
            ) : (
              <ExerciseDayList
                dayId={dayId}
                source={dayExercises}
                exercises={exercises}
                programDays={programDays}
                programExercises={programPe}
                onSameAs={(peId, sameAsId) => {
                  void setProgramExerciseSameAs(peId, sameAsId).catch(
                    handleProgramSettingsError,
                  )
                }}
                onMove={moveProgramExercise}
                onReorder={reorderProgramExercises}
                onEdit={(pe) => {
                  const exercise = exercises.find((e) => e.id === pe.exerciseId)
                  setDialog({
                    type: 'rename',
                    exerciseId: pe.exerciseId,
                    name: exercise?.name ?? '',
                    peId: pe.id,
                    sets: pe.targetSets,
                    reps: pe.targetReps,
                    usesWeight: pe.usesWeight,
                  })
                }}
                onRemove={removeProgramExercise}
              />
            )}
            {dayExercises.length > 0 ? (
              <div className="border-t border-rule px-4 py-2.5 text-xs text-muted-foreground">
                Same lift on two days stays separate in stats unless you pick
                Same as: the match shows on every grouped day. Unlink with
                Separate. Removing a lift from a day does not delete past
                sessions.
              </div>
            ) : null}
          </section>
        </div>
      )}

      {programs.length > 0 && days.length > 0 ? (
        <FadeIn className="mt-4">
          <section className="panel">
            <div className="border-b border-rule px-4 py-2.5">
              <span className="field-label">Weekdays</span>
              {selectedProgram ? (
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {selectedProgram.name}
                </span>
              ) : null}
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <p className="text-sm text-muted-foreground sm:col-span-2">
                If you always train a program day on the same weekday, set it
                here. Leave the rest unset. History dates stay as they are until
                you apply.
              </p>
              {days.map((day) => {
                const taken = new Set(
                  days
                    .filter(
                      (other) => other.id !== day.id && other.weekday != null,
                    )
                    .map((other) => other.weekday),
                )
                return (
                  <div
                    key={day.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <Label
                      htmlFor={`weekday-${day.id}`}
                      className="min-w-0 truncate font-medium"
                    >
                      {day.name}
                    </Label>
                    <Select
                      value={day.weekday == null ? 'none' : String(day.weekday)}
                      onValueChange={(value) => {
                        void setDayWeekday(
                          day.id,
                          parseIsoWeekday(value),
                        ).catch((error) => {
                          if (error instanceof WeekdayMigrationError) {
                            setMigrationOpen(true)
                            return
                          }
                          toast.error('Could not save', {
                            description:
                              error instanceof Error
                                ? error.message
                                : 'Try again.',
                          })
                        })
                      }}
                    >
                      <SelectTrigger
                        id={`weekday-${day.id}`}
                        size="sm"
                        className="w-40"
                      >
                        <SelectValue placeholder="Not set" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Not set</SelectItem>
                        {WEEKDAYS.map((weekday) => (
                          <SelectItem
                            key={weekday.value}
                            value={String(weekday.value)}
                            disabled={taken.has(weekday.value)}
                          >
                            {weekday.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
              <p className="max-w-xl text-xs text-muted-foreground">
                Apply puts each cycle in its own week: assigned days on those
                weekdays, the rest on the remaining days. One session per
                calendar day.
              </p>
              <Button
                size="sm"
                disabled={weekdayPreview.changes.length === 0}
                onClick={() => setApplyOpen(true)}
              >
                {weekdayPreview.changes.length > 0
                  ? `Update ${weekdayPreview.changes.length} history sessions`
                  : 'Update history'}
              </Button>
            </div>
          </section>
        </FadeIn>
      ) : null}

      <EditorDialog
        key={
          dialog
            ? `${dialog.type}-${'id' in dialog ? dialog.id : dialog.type === 'rename' ? dialog.exerciseId : 'new'}`
            : 'closed'
        }
        dialog={dialog}
        onClose={() => setDialog(null)}
        onAddProgram={(name) => {
          const id = addProgram(name)
          setProgramId(id)
          setDayId('')
        }}
        onRenameProgram={(id, name) => renameProgram(id, name)}
        onAddDay={(name) => {
          const id = addDay(programId, name)
          setDayId(id)
        }}
        onRenameDay={(id, name) => renameDay(id, name)}
        onAddExercise={(value) =>
          addExerciseToDay({ programDayId: dayId, ...value })
        }
        onRename={(exerciseId, name, peId, sets, reps, usesWeight) => {
          renameExercise(exerciseId, name)
          updateProgramExerciseTargets(peId, sets, reps, usesWeight)
        }}
      />

      <Dialog
        open={confirm != null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirm?.type === 'program'
                ? 'Delete this program?'
                : 'Delete this day?'}
            </DialogTitle>
            <DialogDescription>
              {confirm?.type === 'program'
                ? `Removes ${confirm.name}, its days, and exercise targets. Past sessions stay in History.`
                : confirm
                  ? `Removes ${confirm.name} and its exercise targets. Past sessions stay in History.`
                  : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirm(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (!confirm) return
                if (confirm.type === 'program') {
                  const remaining = programs.filter((p) => p.id !== confirm.id)
                  const nextProgram = remaining[0]
                  removeProgram(confirm.id)
                  setProgramId(nextProgram?.id ?? '')
                  const first = programDays
                    .filter((d) => d.programId === nextProgram?.id)
                    .sort((a, b) => a.sortOrder - b.sortOrder)[0]
                  setDayId(first?.id ?? '')
                } else {
                  const remaining = days.filter((d) => d.id !== confirm.id)
                  removeDay(confirm.id)
                  setDayId(remaining[0]?.id ?? '')
                }
                setConfirm(null)
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={migrationOpen} onOpenChange={setMigrationOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add the weekday column</DialogTitle>
            <DialogDescription>
              Paste this in the Supabase SQL Editor, run it, then set the
              weekday again.
            </DialogDescription>
          </DialogHeader>
          <pre className="max-h-48 overflow-auto rounded-md border bg-muted px-3 py-2 text-xs">
            {WEEKDAY_MIGRATION_SQL}
          </pre>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(WEEKDAY_MIGRATION_SQL)
                toast.success('SQL copied')
              }}
            >
              Copy SQL
            </Button>
            <Button type="button" onClick={() => setMigrationOpen(false)}>
              Done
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

      <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update history dates?</DialogTitle>
            <DialogDescription>
              {weekdayPreview.changes.length} session
              {weekdayPreview.changes.length === 1 ? '' : 's'} will move
              {weekdaySummary ? ` (${weekdaySummary})` : ''}. Each calendar day
              keeps a single session.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setApplyOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                const result = applyProgramWeekdays(programId)
                setApplyOpen(false)
                if (result.updated === 0) {
                  toast.message('No history dates changed.')
                  return
                }
                toast.success(
                  result.skipped > 0
                    ? `Updated ${result.updated} sessions. ${result.skipped} skipped.`
                    : `Updated ${result.updated} history sessions.`,
                )
              }}
            >
              Update history
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ExerciseDayList({
  dayId,
  source,
  exercises,
  programDays,
  programExercises,
  onSameAs,
  onMove,
  onReorder,
  onEdit,
  onRemove,
}: {
  dayId: string
  source: ProgramExercise[]
  exercises: Exercise[]
  programDays: ProgramDay[]
  programExercises: ProgramExercise[]
  onSameAs: (peId: string, sameAsId: string | null) => void
  onMove: (id: string, direction: 'up' | 'down') => void
  onReorder: (dayId: string, orderedIds: string[]) => void
  onEdit: (pe: ProgramExercise) => void
  onRemove: (id: string) => void
}) {
  const [items, setItems] = useState(source)
  const itemsRef = useRef(items)
  itemsRef.current = items

  useEffect(() => {
    setItems(source)
  }, [source])

  return (
    <Reorder.Group
      axis="y"
      values={items}
      onReorder={setItems}
      className="flex-1 p-1.5"
    >
      {items.map((pe, index) => {
        const group = sameAsGroup(programExercises, pe.id).sort((a, b) => {
          const dayA =
            programDays.find((day) => day.id === a.programDayId)?.sortOrder ?? 0
          const dayB =
            programDays.find((day) => day.id === b.programDayId)?.sortOrder ?? 0
          if (dayA !== dayB) return dayA - dayB
          return a.sortOrder - b.sortOrder
        })
        const partners = group.filter((member) => member.id !== pe.id)
        const grouped = partners.length > 0
        const groupValue = `group:${canonicalPeId(programExercises, pe.id)}`
        const partnerLabel =
          partners.length === 1
            ? `Same as ${peSlotLabel(partners[0], exercises, programDays)}`
            : `Grouped with ${partners
                .map((member) => peSlotLabel(member, exercises, programDays))
                .join(', ')}`
        const sameAsOptions = grouped
          ? []
          : programExercises
              .filter((other) => other.id !== pe.id)
              .map((other) => {
                const otherGroup = sameAsGroup(programExercises, other.id)
                const label =
                  otherGroup.length > 1
                    ? `Join ${otherGroup
                        .map((member) =>
                          peSlotLabel(member, exercises, programDays),
                        )
                        .join(', ')}`
                    : `Same as ${peSlotLabel(other, exercises, programDays)}`
                return { id: other.id, label }
              })
        return (
          <ExerciseRow
            key={pe.id}
            pe={pe}
            index={index}
            last={index === items.length - 1}
            name={
              exercises.find((exercise) => exercise.id === pe.exerciseId)
                ?.name ?? 'Unknown'
            }
            grouped={grouped}
            groupValue={groupValue}
            partnerLabel={partnerLabel}
            sameAsOptions={sameAsOptions}
            onSameAs={onSameAs}
            onMove={onMove}
            onEdit={() => onEdit(pe)}
            onRemove={() => onRemove(pe.id)}
            onDragEnd={() =>
              onReorder(
                dayId,
                itemsRef.current.map((row) => row.id),
              )
            }
          />
        )
      })}
    </Reorder.Group>
  )
}

function ExerciseRow({
  pe,
  index,
  last,
  name,
  grouped,
  groupValue,
  partnerLabel,
  sameAsOptions,
  onSameAs,
  onMove,
  onEdit,
  onRemove,
  onDragEnd,
}: {
  pe: ProgramExercise
  index: number
  last: boolean
  name: string
  grouped: boolean
  groupValue: string
  partnerLabel: string
  sameAsOptions: Array<{ id: string; label: string }>
  onSameAs: (peId: string, sameAsId: string | null) => void
  onMove: (id: string, direction: 'up' | 'down') => void
  onEdit: () => void
  onRemove: () => void
  onDragEnd: () => void
}) {
  const controls = useDragControls()
  const reduce = useReducedMotion()

  return (
    <Reorder.Item
      value={pe}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEnd}
      whileDrag={
        reduce
          ? undefined
          : {
              scale: 1.02,
              zIndex: 20,
              boxShadow: 'var(--shadow-lift)',
            }
      }
      className="relative mb-0.5 flex min-h-11 items-center gap-2 rounded-[var(--radius-pill)] bg-paper-2 px-2 py-2.5 text-sm hover:bg-paper-3"
    >
      <button
        type="button"
        aria-label={`Drag ${name} to reorder`}
        className="grid size-7 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground active:cursor-grabbing"
        onPointerDown={(event) => controls.start(event)}
      >
        <GripVertical className="size-4" />
      </button>
      <span className="w-4 text-xs text-muted-foreground num">{index + 1}</span>
      <div className="min-w-0 flex-1">
        <div className="font-medium">{name}</div>
        <div className="text-xs text-muted-foreground num">
          {pe.targetSets}×{pe.targetReps}
          {pe.usesWeight ? '' : ', no weight'}
        </div>
        {grouped || sameAsOptions.length > 0 ? (
          <Select
            value={grouped ? groupValue : 'separate'}
            onValueChange={(value) => {
              if (value === 'separate') {
                onSameAs(pe.id, null)
                return
              }
              if (value.startsWith('group:')) return
              onSameAs(pe.id, value)
            }}
          >
            <SelectTrigger
              size="sm"
              className="mt-1.5 h-7 w-full max-w-56 text-xs"
              onPointerDown={(event) => event.stopPropagation()}
            >
              <SelectValue placeholder="Separate in stats" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="separate">Separate in stats</SelectItem>
              {grouped ? (
                <SelectItem value={groupValue}>{partnerLabel}</SelectItem>
              ) : null}
              {sameAsOptions.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
      </div>
      <div className="flex items-center gap-0.5 text-muted-foreground">
        <Button
          size="icon"
          variant="ghost"
          className="size-7"
          disabled={index === 0}
          onClick={() => onMove(pe.id, 'up')}
        >
          <ArrowUp className="size-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="size-7"
          disabled={last}
          onClick={() => onMove(pe.id, 'down')}
        >
          <ArrowDown className="size-4" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className={editIconClass}
          onClick={onEdit}
        >
          <Pencil className="size-3.5" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className={deleteIconClass}
          onClick={onRemove}
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>
    </Reorder.Item>
  )
}

function EditorDialog({
  dialog,
  onClose,
  onAddProgram,
  onRenameProgram,
  onAddDay,
  onRenameDay,
  onAddExercise,
  onRename,
}: {
  dialog: DialogKind | null
  onClose: () => void
  onAddProgram: (name: string) => void
  onRenameProgram: (id: string, name: string) => void
  onAddDay: (name: string) => void
  onRenameDay: (id: string, name: string) => void
  onAddExercise: (value: {
    name: string
    targetSets: number
    targetReps: number
    usesWeight: boolean
  }) => void
  onRename: (
    exerciseId: string,
    name: string,
    peId: string,
    sets: number,
    reps: number,
    usesWeight: boolean,
  ) => void
}) {
  const open = dialog != null
  const title =
    dialog?.type === 'program'
      ? 'Add program'
      : dialog?.type === 'edit-program'
        ? 'Edit program'
        : dialog?.type === 'day'
          ? 'Add day'
          : dialog?.type === 'edit-day'
            ? 'Edit day'
            : dialog?.type === 'exercise'
              ? 'Add exercise'
              : 'Edit exercise'

  const form = useForm({
    defaultValues: {
      name:
        dialog?.type === 'rename' ||
        dialog?.type === 'edit-program' ||
        dialog?.type === 'edit-day'
          ? dialog.name
          : '',
      targetSets: dialog?.type === 'rename' ? dialog.sets : 3,
      targetReps: dialog?.type === 'rename' ? dialog.reps : 8,
      skipWeight: dialog?.type === 'rename' ? !dialog.usesWeight : false,
    },
    onSubmit: ({ value }) => {
      if (!dialog) return
      if (dialog.type === 'program') onAddProgram(value.name)
      if (dialog.type === 'edit-program') onRenameProgram(dialog.id, value.name)
      if (dialog.type === 'day') onAddDay(value.name)
      if (dialog.type === 'edit-day') onRenameDay(dialog.id, value.name)
      if (dialog.type === 'exercise') {
        onAddExercise({
          name: value.name,
          targetSets: value.targetSets,
          targetReps: value.targetReps,
          usesWeight: !value.skipWeight,
        })
      }
      if (dialog.type === 'rename') {
        onRename(
          dialog.exerciseId,
          value.name,
          dialog.peId,
          value.targetSets,
          value.targetReps,
          !value.skipWeight,
        )
      }
      onClose()
    },
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {dialog?.type === 'rename'
              ? 'This updates the exercise name and targets. History stays.'
              : dialog?.type === 'edit-program' || dialog?.type === 'edit-day'
                ? 'Past sessions keep their logged sets.'
                : 'Keep names short. Targets are a starting point, not a lock.'}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            void form.handleSubmit()
          }}
        >
          <form.Field name="name">
            {(field) => (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={field.name}>Name</Label>
                <Input
                  id={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  required
                />
              </div>
            )}
          </form.Field>
          {dialog?.type === 'exercise' || dialog?.type === 'rename' ? (
            <div className="grid grid-cols-2 gap-3">
              <form.Field name="targetSets">
                {(field) => (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={field.name}>Sets</Label>
                    <Input
                      id={field.name}
                      type="number"
                      min={1}
                      className="tabular-nums"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) =>
                        field.handleChange(Number(e.target.value) || 1)
                      }
                    />
                  </div>
                )}
              </form.Field>
              <form.Field name="targetReps">
                {(field) => (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={field.name}>Reps</Label>
                    <Input
                      id={field.name}
                      type="number"
                      min={1}
                      className="tabular-nums"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) =>
                        field.handleChange(Number(e.target.value) || 1)
                      }
                    />
                  </div>
                )}
              </form.Field>
            </div>
          ) : null}
          {dialog?.type === 'exercise' || dialog?.type === 'rename' ? (
            <form.Field name="skipWeight">
              {(field) => (
                <Label className="flex items-center gap-2 font-normal">
                  <Checkbox
                    checked={field.state.value}
                    onCheckedChange={(checked) =>
                      field.handleChange(checked === true)
                    }
                  />
                  Skip weight
                </Label>
              )}
            </form.Field>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
