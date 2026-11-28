import { useMemo, useState } from 'react'
import { FilterChip } from '@/components/filter-chip'
import { PageHeader } from '@/components/page-header'
import { CategoryBarChart, TimeSeriesChart } from '@/components/progress-charts'
import {
  changeLabel,
  ChartCard,
  describePoint,
  SummaryCard,
  TrendBadge,
  TrendCallout,
} from '@/components/progress-ui'
import { Input } from '@/components/ui/input'
import { compareIso, isoDaysAgo, todayIso } from '@/lib/dates'
import { activeProgram, uniqueStatsExercises } from '@/lib/program'
import { useStore } from '@/lib/store'
import { buildProgressView, formatKg, type DashboardFilters } from '@/lib/stats'

type RangePreset = '30' | '90' | 'all' | 'custom'

export function ChartsPage() {
  const {
    programs,
    sessions,
    sessionSets,
    exercises,
    programDays,
    programExercises,
  } = useStore()
  const program = activeProgram(programs)
  const [preset, setPreset] = useState<RangePreset>('90')
  const [from, setFrom] = useState(isoDaysAgo(90))
  const [to, setTo] = useState(todayIso())
  const [dayIds, setDayIds] = useState<string[]>([])
  const [exerciseId, setExerciseId] = useState('all')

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

  const filters: DashboardFilters = {
    from,
    to,
    dayIds,
    exerciseId,
    programId: program?.id,
  }

  const view = useMemo(
    () =>
      buildProgressView({
        sessions,
        sessionSets,
        exercises,
        programDays,
        programExercises,
        filters,
      }),
    [
      sessions,
      sessionSets,
      exercises,
      programDays,
      programExercises,
      from,
      to,
      dayIds,
      exerciseId,
      program?.id,
    ],
  )

  const selectedExercise = exerciseOptions.find((item) => item.id === exerciseId)
  const selectedMover = view.movers.find((row) => row.exerciseId === exerciseId)
  const usesLoad = view.points.some((p) => p.bestWeightKg > 0)
  const loadRows = view.points.map((p) => ({
    date: p.date,
    dateIso: p.dateIso,
    value: usesLoad ? p.bestWeightKg : p.bestReps,
  }))
  const e1rmRows = view.points.map((p) => ({
    date: p.date,
    dateIso: p.dateIso,
    value: Math.round(p.e1rm * 10) / 10,
  }))
  const exerciseVolumeRows = (
    usesLoad || exerciseId === 'all'
      ? view.volumeSeries.map((p) => ({
          label: p.dateLabel,
          value: Math.round(p.volume),
        }))
      : view.points.map((p) => ({
          label: p.dateLabel,
          value: p.totalReps,
        }))
  )
  const dayVolumeRows = view.dayVolume.map((p) => ({
    label: p.dayName,
    value: Math.round(p.volume),
  }))
  const totalReps = view.points.reduce((sum, p) => sum + p.totalReps, 0)

  function toggleDay(id: string) {
    setDayIds((current) =>
      current.includes(id) ? current.filter((d) => d !== id) : [...current, id],
    )
    setExerciseId('all')
  }

  return (
    <div>
      <PageHeader
        title="Charts"
        subtitle={
          exerciseId !== 'all' && !usesLoad
            ? 'Reps over time for this lift. No weight logged.'
            : program
              ? `Progress for ${program.name}. Pick an exercise to see its trend.`
              : 'Pick an exercise to see its weight and 1RM trend.'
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
          <select
            className="h-9 w-48 rounded-[var(--radius-pill)] border border-input bg-paper-3 px-2 text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring"
            value={exerciseId}
            onChange={(e) => setExerciseId(e.target.value)}
          >
            <option value="all">All exercises</option>
            {exerciseOptions.map((exercise) => (
              <option key={exercise.id} value={exercise.id}>
                {exercise.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="panel mb-6 grid grid-cols-2 divide-x divide-y divide-border min-[60rem]:grid-cols-4 min-[60rem]:divide-y-0">
        <SummaryCard label="Sessions" value={String(view.sessionCount)} />
        <SummaryCard
          label={
            exerciseId !== 'all' && !usesLoad ? 'Total reps' : 'Volume (kg)'
          }
          value={
            exerciseId !== 'all' && !usesLoad
              ? String(totalReps)
              : view.totalVolume === 0
                ? '0'
                : formatKg(view.totalVolume, 0)
          }
        />
        <SummaryCard
          label="Progressing"
          value={String(view.progressing)}
          hint="lifts up vs first session in range"
          tone="up"
        />
        <SummaryCard
          label="Regressing"
          value={String(view.regressing)}
          hint="lifts down vs first session in range"
          tone="down"
        />
      </div>

      {selectedExercise && selectedMover ? (
        <TrendCallout row={selectedMover} />
      ) : null}

      <div
        className={
          exerciseId === 'all'
            ? 'mb-6 grid gap-4 lg:grid-cols-[2fr_1fr]'
            : 'mb-6 grid gap-4 lg:grid-cols-2'
        }
      >
        {exerciseId === 'all' ? (
          <>
            <ChartCard title="Session volume (kg)">
              <CategoryBarChart
                rows={exerciseVolumeRows}
                ariaLabel="Session volume over time"
                yLabel="Volume (kg)"
              />
            </ChartCard>
            <ChartCard title="Volume by day (kg)">
              <CategoryBarChart
                rows={dayVolumeRows}
                ariaLabel="Volume by program day"
                yLabel="Volume (kg)"
              />
            </ChartCard>
          </>
        ) : usesLoad ? (
          <>
            <ChartCard
              title={`Best weight, ${selectedExercise?.label ?? 'Exercise'}`}
              description="Heaviest filled set each session. Dashed line is the trend."
            >
              <TimeSeriesChart
                rows={loadRows}
                ariaLabel="Best weight over time"
                yLabel="kg"
                showTrend
              />
            </ChartCard>
            <ChartCard
              title="Estimated 1RM"
              description="Epley estimate from the strongest set that session."
            >
              <TimeSeriesChart
                rows={e1rmRows}
                ariaLabel="Estimated one-rep max over time"
                yLabel="kg"
                showTrend
              />
            </ChartCard>
            <ChartCard
              title="Exercise volume"
              description="kg × reps for this lift only."
              className="lg:col-span-2"
            >
              <CategoryBarChart
                rows={exerciseVolumeRows}
                ariaLabel="Exercise volume over time"
                yLabel="Volume (kg)"
              />
            </ChartCard>
          </>
        ) : (
          <>
            <ChartCard
              title={`Best reps, ${selectedExercise?.label ?? 'Exercise'}`}
              description="Highest filled set each session. Dashed line is the trend."
            >
              <TimeSeriesChart
                rows={loadRows}
                ariaLabel="Best reps over time"
                yLabel="reps"
                showTrend
              />
            </ChartCard>
            <ChartCard
              title="Session reps"
              description="Sum of filled reps each session."
            >
              <CategoryBarChart
                rows={exerciseVolumeRows}
                ariaLabel="Session reps over time"
                yLabel="Reps"
              />
            </ChartCard>
          </>
        )}
      </div>

      <div className="panel">
        <div className="border-b border-rule px-4 py-3">
          <h2 className="text-sm font-medium">Progress and regress</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            First vs last logged session in the current filters.
          </p>
        </div>
        {view.movers.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Log at least two sessions for an exercise in this range.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="ledger min-w-[640px]">
              <thead>
                <tr className="border-b border-rule text-left">
                  <th className="field-label px-4 py-2 font-medium">Exercise</th>
                  <th className="field-label px-3 py-2 font-medium">First</th>
                  <th className="field-label px-3 py-2 font-medium">Last</th>
                  <th className="field-label px-3 py-2 font-medium">Change</th>
                  <th className="field-label px-3 py-2 font-medium">Trend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {view.movers.map((row) => (
                  <tr key={row.exerciseId}>
                    <td className="px-4 py-2.5 align-middle font-medium">
                      {row.exerciseName}
                    </td>
                    <td className="measured px-3 py-2.5 align-middle whitespace-nowrap text-muted-foreground">
                      {describePoint(row.first, row.metric)}
                    </td>
                    <td className="measured px-3 py-2.5 align-middle whitespace-nowrap text-muted-foreground">
                      {describePoint(row.last, row.metric)}
                    </td>
                    <td className="measured px-3 py-2.5 align-middle whitespace-nowrap">
                      {changeLabel(row)}
                    </td>
                    <td className="px-3 py-2.5 align-middle">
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
  )
}
