import { useMemo } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useStore } from '@/lib/store'
import type { LoggerRow } from '@/lib/types'
import { cn } from '@/lib/utils'

function parseNumber(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed === '') return null
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : null
}

function moveDown(current: HTMLInputElement) {
  const col = current.dataset.loggerCol
  const row = Number(current.dataset.rowIndex)
  if (!col || Number.isNaN(row)) return
  const next = document.querySelector<HTMLInputElement>(
    `input[data-logger-col="${col}"][data-row-index="${row + 1}"]`,
  )
  next?.focus()
  next?.select()
}

function NumberCell({
  row,
  field,
  col,
  className,
}: {
  row: LoggerRow
  field: 'reps' | 'weightKg'
  col: string
  className?: string
}) {
  const { updateSet } = useStore()

  return (
    <input
      type="number"
      inputMode={field === 'weightKg' ? 'decimal' : 'numeric'}
      step={field === 'weightKg' ? 0.5 : 1}
      min={0}
      value={row[field] ?? ''}
      data-logger-col={col}
      data-row-index={row.rowIndex}
      placeholder={field === 'weightKg' ? 'kg' : undefined}
      aria-label={field === 'weightKg' ? 'Weight in kilograms' : 'Reps'}
      className={cn('cell-input', className)}
      onChange={(e) =>
        updateSet(row.setId, { [field]: parseNumber(e.target.value) })
      }
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          moveDown(e.currentTarget)
        }
      }}
    />
  )
}

function groupedRows(rows: LoggerRow[]) {
  const groups: { exerciseId: string; name: string; rows: LoggerRow[] }[] = []
  for (const row of rows) {
    const last = groups[groups.length - 1]
    if (last && last.exerciseId === row.exerciseId) {
      last.rows.push(row)
    } else {
      groups.push({
        exerciseId: row.exerciseId,
        name: row.exerciseName,
        rows: [row],
      })
    }
  }
  return groups
}

function filled(row: LoggerRow) {
  return row.reps != null && (!row.usesWeight || row.weightKg != null)
}

export function SetLogger({ sessionId }: { sessionId: string }) {
  const { loggerRows, programExercises, sessions, addSet, removeSet } =
    useStore()
  const data = useMemo(() => loggerRows(sessionId), [loggerRows, sessionId])
  const groups = groupedRows(data)
  const session = sessions.find((s) => s.id === sessionId)
  const canRemoveSets =
    session?.status === 'in_progress' || session?.id.startsWith('live_')

  return (
    <>
      <div className="panel hidden min-[60rem]:block">
        <table className="ledger">
          <thead>
            <tr className="border-b border-rule">
              <th className="field-label w-[32%] px-4 py-2.5 font-medium">
                Exercise
              </th>
              <th className="field-label w-16 px-3 py-2.5 font-medium">Set</th>
              <th className="field-label w-32 px-3 py-2.5 font-medium">Reps</th>
              <th className="field-label w-36 px-3 py-2.5 font-medium">
                Weight (kg)
              </th>
              <th className="field-label px-4 py-2.5 font-medium">Last time</th>
              {canRemoveSets ? (
                <th className="field-label w-12 px-2 py-2.5 font-medium">
                  <span className="sr-only">Remove set</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) =>
              group.rows.map((row, i) => {
                const pe = programExercises.find(
                  (item) =>
                    item.programDayId === session?.programDayId &&
                    item.exerciseId === row.exerciseId,
                )
                const canRemove = canRemoveSets && group.rows.length > 1
                return (
                  <tr
                    key={row.setId}
                    className={cn(
                      i === 0 && 'border-t border-rule',
                      filled(row) && 'bg-ok-soft',
                    )}
                  >
                    {i === 0 ? (
                      <td
                        rowSpan={group.rows.length}
                        className="border-r border-rule bg-paper-2 px-4 py-3 align-top"
                      >
                        <div className="font-medium">{row.exerciseName}</div>
                        {pe ? (
                          <div className="measured mt-0.5 text-xs text-muted-foreground">
                            Target {pe.targetSets}×{pe.targetReps}
                            {pe.usesWeight ? '' : ', no weight'}
                          </div>
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="-ml-2 mt-2 h-9 text-primary"
                          onClick={() => addSet(row.sessionId, row.exerciseId)}
                        >
                          <Plus className="size-3.5" />
                          Add set
                        </Button>
                      </td>
                    ) : null}
                    <td className="measured px-3 py-1 text-muted-foreground">
                      {row.setNumber}
                    </td>
                    <td className="px-2 py-1">
                      <NumberCell row={row} field="reps" col="reps" />
                    </td>
                    <td className="px-2 py-1">
                      {row.usesWeight ? (
                        <NumberCell row={row} field="weightKg" col="weight" />
                      ) : (
                        <span className="px-2 text-muted-foreground">none</span>
                      )}
                    </td>
                    <td className="measured px-4 py-1 text-cool">
                      {row.lastTime ?? 'none'}
                    </td>
                    {canRemoveSets ? (
                      <td className="px-1 py-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={!canRemove}
                          className="size-9 text-destructive hover:bg-bad-soft hover:text-destructive disabled:text-muted-foreground"
                          aria-label={
                            canRemove
                              ? `Remove set ${row.setNumber}`
                              : 'Keep at least one set'
                          }
                          onClick={() => removeSet(row.setId)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </td>
                    ) : null}
                  </tr>
                )
              }),
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-3 min-[60rem]:hidden">
        {groups.map((group) => (
          <div key={group.exerciseId} className="panel">
            <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
              <div className="font-medium">{group.name}</div>
              <div className="measured text-xs text-cool">
                Last: {group.rows[0]?.lastTime ?? 'none'}
              </div>
            </div>
            <div className="divide-y divide-border">
              {group.rows.map((row) => {
                const canRemove = canRemoveSets && group.rows.length > 1
                return (
                  <div
                    key={row.setId}
                    className={cn(
                      'flex items-center gap-3 px-4 py-2',
                      filled(row) && 'bg-ok-soft',
                    )}
                  >
                    <span className="measured w-12 text-xs text-muted-foreground">
                      Set {row.setNumber}
                    </span>
                    <NumberCell
                      row={row}
                      field="reps"
                      col="reps"
                      className="h-11 flex-1 border-input bg-paper-3"
                    />
                    {row.usesWeight ? (
                      <NumberCell
                        row={row}
                        field="weightKg"
                        col="weight"
                        className="h-11 flex-1 border-input bg-paper-3"
                      />
                    ) : null}
                    {canRemoveSets ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={!canRemove}
                        className="size-11 shrink-0 text-destructive hover:bg-bad-soft hover:text-destructive disabled:text-muted-foreground"
                        aria-label={
                          canRemove
                            ? `Remove set ${row.setNumber}`
                            : 'Keep at least one set'
                        }
                        onClick={() => removeSet(row.setId)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                )
              })}
            </div>
            <div className="px-2 py-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-primary"
                onClick={() => {
                  const last = group.rows[group.rows.length - 1]
                  if (last) addSet(last.sessionId, last.exerciseId)
                }}
              >
                <Plus className="size-3.5" />
                Add set
              </Button>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
