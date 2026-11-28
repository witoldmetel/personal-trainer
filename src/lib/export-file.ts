import * as XLSX from 'xlsx'
import { compareIso, todayIso } from '@/lib/dates'
import { APP_FIELDS, type MappedSet } from '@/lib/import-file'
import { isFilledSet, type StoreState } from '@/lib/types'

export type ProgramExport = {
  programName: string
  filename: string
  rows: MappedSet[]
  planCount: number
  historyCount: number
}

function fileSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'program'
  )
}

function exerciseName(
  state: StoreState,
  exerciseId: string,
): string | null {
  const name = state.exercises.find((item) => item.id === exerciseId)?.name.trim()
  return name || null
}

function planMappedSets(
  state: StoreState,
  programId: string,
): MappedSet[] {
  const days = state.programDays
    .filter((day) => day.programId === programId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
  const rows: MappedSet[] = []
  for (const day of days) {
    const lifts = state.programExercises
      .filter((pe) => pe.programDayId === day.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
    for (const pe of lifts) {
      const name = exerciseName(state, pe.exerciseId)
      if (!name) continue
      const targetSets = Math.max(pe.targetSets, 1)
      const targetReps = pe.targetReps > 0 ? pe.targetReps : 8
      for (let setNumber = 1; setNumber <= targetSets; setNumber += 1) {
        rows.push({
          date: '',
          dayName: day.name,
          exerciseName: name,
          setNumber,
          reps: targetReps,
          weightKg: 0,
          usesWeight: pe.usesWeight,
        })
      }
    }
  }
  return rows
}

function historyMappedSets(
  state: StoreState,
  programId: string,
): MappedSet[] {
  const dayById = new Map(
    state.programDays
      .filter((day) => day.programId === programId)
      .map((day) => [day.id, day] as const),
  )
  const sessions = state.sessions
    .filter((session) => session.programDayId && dayById.has(session.programDayId))
    .sort((a, b) => {
      const byDate = compareIso(a.performedOn, b.performedOn)
      return byDate !== 0 ? byDate : a.id.localeCompare(b.id)
    })
  const rows: MappedSet[] = []
  for (const session of sessions) {
    const day = session.programDayId
      ? dayById.get(session.programDayId)
      : undefined
    if (!day) continue
    const sets = state.sessionSets
      .filter((set) => set.sessionId === session.id && isFilledSet(set))
      .sort((a, b) => {
        const peA = state.programExercises.find(
          (pe) =>
            pe.programDayId === day.id && pe.exerciseId === a.exerciseId,
        )
        const peB = state.programExercises.find(
          (pe) =>
            pe.programDayId === day.id && pe.exerciseId === b.exerciseId,
        )
        const byLift = (peA?.sortOrder ?? 999) - (peB?.sortOrder ?? 999)
        if (byLift !== 0) return byLift
        return a.setNumber - b.setNumber
      })
    for (const set of sets) {
      const name = exerciseName(state, set.exerciseId)
      if (!name || set.reps == null) continue
      const weightKg = set.weightKg ?? 0
      rows.push({
        date: session.performedOn,
        dayName: day.name,
        exerciseName: name,
        setNumber: set.setNumber,
        reps: set.reps,
        weightKg,
        usesWeight: weightKg > 0,
      })
    }
  }
  return rows
}

export function buildProgramExport(
  state: StoreState,
  programId: string,
): ProgramExport | null {
  const program = state.programs.find((item) => item.id === programId)
  if (!program) return null
  const plan = planMappedSets(state, programId)
  const history = historyMappedSets(state, programId)
  return {
    programName: program.name,
    filename: `${fileSlug(program.name)}-${todayIso()}.xlsx`,
    rows: [...plan, ...history],
    planCount: plan.length,
    historyCount: history.length,
  }
}

function toWorkbook(built: ProgramExport) {
  const workbook = XLSX.utils.book_new()
  const aoa: Array<Array<string | number>> = [
    [...APP_FIELDS],
    ...built.rows.map((row) => [
      row.date,
      row.dayName,
      row.exerciseName,
      row.setNumber,
      row.reps,
      row.date ? row.weightKg : row.usesWeight ? '' : 0,
    ]),
  ]
  const sheet = XLSX.utils.aoa_to_sheet(aoa)
  XLSX.utils.book_append_sheet(workbook, sheet, 'Log')
  return workbook
}

export function downloadProgramExport(built: ProgramExport) {
  XLSX.writeFile(toWorkbook(built), built.filename)
}
