import { compareIso, dateIso, isSameIsoDay, todayIso } from '@/lib/dates'
import { createId } from '@/lib/ids'
import { ProgramSettingsMigrationError } from '@/lib/program'
import {
  parseIsoWeekday,
  spreadDuplicateDates,
  WeekdayMigrationError,
} from '@/lib/schedule'
import { supabase } from '@/lib/supabase'
import {
  type Exercise,
  isFilledSet,
  type Program,
  type ProgramDay,
  type ProgramExercise,
  type Session,
  type SessionSet,
  type SessionStatus,
  type StoreState,
} from '@/lib/types'

export const emptyGym: StoreState = {
  programs: [],
  programDays: [],
  exercises: [],
  programExercises: [],
  sessions: [],
  sessionSets: [],
}

type ProgramRow = {
  id: string
  name: string
  is_active?: boolean | null
  mover_pe_ids?: string[] | string | null
}
type ProgramDayRow = {
  id: string
  program_id: string
  name: string
  sort_order: number
  weekday?: number | null
}
type ExerciseRow = { id: string; name: string; muscle_group: string | null }
type ProgramExerciseRow = {
  id: string
  program_day_id: string
  exercise_id: string
  sort_order: number
  target_sets: number
  target_reps: number
  uses_weight?: boolean | null
  same_as_id?: string | null
}
type SessionRow = {
  id: string
  program_day_id: string | null
  performed_on: string
  status: SessionStatus
}
type SessionSetRow = {
  id: string
  session_id: string
  exercise_id: string
  set_number: number
  reps: number | null
  weight_kg: number | string | null
}

function client() {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

async function userId(): Promise<string> {
  const { data, error } = await client().auth.getUser()
  if (error || !data.user) throw new Error('Not signed in.')
  return data.user.id
}

async function throwIfError(error: { message: string } | null) {
  if (error) throw new Error(error.message)
}

const PAGE_SIZE = 1000

async function fetchRows<T>(
  table: string,
  columns: string,
): Promise<{ data: T[]; error: { message: string } | null }> {
  const db = client()
  const data: T[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const result = await db
      .from(table)
      .select(columns)
      .order('id')
      .range(from, from + PAGE_SIZE - 1)
    if (result.error) return { data: [], error: result.error }
    const chunk = (result.data ?? []) as T[]
    data.push(...chunk)
    if (chunk.length < PAGE_SIZE) return { data, error: null }
  }
}

function isUnknownUsesWeight(message: string): boolean {
  return /uses_weight/i.test(message)
}

function isUnknownWeekday(message: string): boolean {
  return /weekday/i.test(message)
}

function isUnknownProgramSettings(message: string): boolean {
  return /is_active|mover_pe_ids|same_as_id/i.test(message)
}

function parseMoverPeIds(value: unknown): string[] {
  const raw = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? (() => {
          try {
            return JSON.parse(value) as unknown
          } catch {
            return value.split(',').map((item) => item.trim())
          }
        })()
      : []
  if (!Array.isArray(raw)) return []
  return raw
    .filter(
      (item): item is string => typeof item === 'string' && item.length > 0,
    )
    .slice(0, 4)
}

function withoutUsesWeight<T extends object>(row: T): Omit<T, 'uses_weight'> {
  const next = { ...row } as T & { uses_weight?: unknown }
  delete next.uses_weight
  return next
}

function withoutWeekday<T extends object>(row: T): Omit<T, 'weekday'> {
  const next = { ...row } as T & { weekday?: unknown }
  delete next.weekday
  return next
}

function withoutSameAs<T extends object>(row: T): Omit<T, 'same_as_id'> {
  const next = { ...row } as T & { same_as_id?: unknown }
  delete next.same_as_id
  return next
}

function withoutProgramFlags<T extends object>(
  row: T,
): Omit<T, 'is_active' | 'mover_pe_ids'> {
  const next = { ...row } as T & {
    is_active?: unknown
    mover_pe_ids?: unknown
  }
  delete next.is_active
  delete next.mover_pe_ids
  return next
}

export async function loadGym(): Promise<StoreState> {
  const [
    programs,
    programDays,
    exercises,
    programExercises,
    sessions,
    sessionSets,
  ] = await Promise.all([
    fetchRows<ProgramRow>('programs', 'id, name, is_active, mover_pe_ids'),
    fetchRows<ProgramDayRow>(
      'program_days',
      'id, program_id, name, sort_order, weekday',
    ),
    fetchRows<ExerciseRow>('exercises', 'id, name, muscle_group'),
    fetchRows<ProgramExerciseRow>(
      'program_exercises',
      'id, program_day_id, exercise_id, sort_order, target_sets, target_reps, uses_weight, same_as_id',
    ),
    fetchRows<SessionRow>(
      'sessions',
      'id, program_day_id, performed_on, status',
    ),
    fetchRows<SessionSetRow>(
      'session_sets',
      'id, session_id, exercise_id, set_number, reps, weight_kg',
    ),
  ])

  let programsResult = programs
  if (
    programsResult.error &&
    isUnknownProgramSettings(programsResult.error.message)
  ) {
    programsResult = await fetchRows<ProgramRow>('programs', 'id, name')
  }

  let daysResult = programDays
  if (daysResult.error && isUnknownWeekday(daysResult.error.message)) {
    daysResult = await fetchRows<ProgramDayRow>(
      'program_days',
      'id, program_id, name, sort_order',
    )
  }

  let peResult = programExercises
  if (
    peResult.error &&
    (isUnknownUsesWeight(peResult.error.message) ||
      isUnknownProgramSettings(peResult.error.message))
  ) {
    peResult = await fetchRows<ProgramExerciseRow>(
      'program_exercises',
      'id, program_day_id, exercise_id, sort_order, target_sets, target_reps, uses_weight',
    )
  }
  if (peResult.error && isUnknownUsesWeight(peResult.error.message)) {
    peResult = await fetchRows<ProgramExerciseRow>(
      'program_exercises',
      'id, program_day_id, exercise_id, sort_order, target_sets, target_reps',
    )
  }

  for (const result of [
    programsResult,
    daysResult,
    exercises,
    peResult,
    sessions,
    sessionSets,
  ]) {
    await throwIfError(result.error)
  }

  const built: StoreState = {
    programs: programsResult.data.map((row) => ({
      id: row.id,
      name: row.name,
      isActive: row.is_active === true,
      moverPeIds: parseMoverPeIds(row.mover_pe_ids),
    })),
    programDays: daysResult.data.map((row) => ({
      id: row.id,
      programId: row.program_id,
      name: row.name,
      sortOrder: row.sort_order,
      weekday: parseIsoWeekday(row.weekday),
    })),
    exercises: exercises.data.map((row) => ({
      id: row.id,
      name: row.name,
      muscleGroup: row.muscle_group ?? undefined,
    })),
    programExercises: peResult.data.map((row) => ({
      id: row.id,
      programDayId: row.program_day_id,
      exerciseId: row.exercise_id,
      sortOrder: row.sort_order,
      targetSets: row.target_sets,
      targetReps: row.target_reps,
      usesWeight: row.uses_weight !== false,
      sameAsId: row.same_as_id ?? null,
    })),
    sessions: sessions.data.map((row) => ({
      id: row.id,
      programDayId: row.program_day_id,
      performedOn: dateIso(row.performed_on),
      status: row.status,
    })),
    sessionSets: sessionSets.data.map((row) => ({
      id: row.id,
      sessionId: row.session_id,
      exerciseId: row.exercise_id,
      setNumber: row.set_number,
      reps: row.reps,
      weightKg: row.weight_kg == null ? null : Number(row.weight_kg),
    })),
  }

  const emptied = await dropEmptyDoneSessions(built)
  const fresh = await dropStaleInProgress(emptied)
  const state = await uniqueSessionDates(fresh)
  const missing = deriveMissingProgramExercises(state)
  const withMissing = {
    ...state,
    programExercises: [...state.programExercises, ...missing],
  }
  const flagged = applySkipWeightFromHistory(withMissing)
  const changedFlags = flagged.filter((pe) => {
    const prev = withMissing.programExercises.find((row) => row.id === pe.id)
    return prev != null && prev.usesWeight !== pe.usesWeight
  })
  const next =
    missing.length === 0 && changedFlags.length === 0
      ? state
      : { ...state, programExercises: flagged }
  if (missing.length > 0 || changedFlags.length > 0) {
    const uid = await userId()
    if (missing.length > 0) {
      try {
        await insertChunked(
          'program_exercises',
          missing.map((row) => ({
            id: row.id,
            user_id: uid,
            program_day_id: row.programDayId,
            exercise_id: row.exerciseId,
            sort_order: row.sortOrder,
            target_sets: row.targetSets,
            target_reps: row.targetReps,
            uses_weight: row.usesWeight,
          })),
        )
      } catch {
        await insertChunked(
          'program_exercises',
          missing.map((row) => ({
            id: row.id,
            user_id: uid,
            program_day_id: row.programDayId,
            exercise_id: row.exerciseId,
            sort_order: row.sortOrder,
            target_sets: row.targetSets,
            target_reps: row.targetReps,
          })),
        )
      }
    }
    for (const row of changedFlags) {
      try {
        await persistProgramExerciseTargets(
          row.id,
          row.targetSets,
          row.targetReps,
          row.usesWeight,
        )
      } catch {
        break
      }
    }
  }
  return ensureTodaySessionSets(next)
}

function deriveMissingProgramExercises(state: StoreState): ProgramExercise[] {
  const missing: ProgramExercise[] = []
  for (const day of state.programDays) {
    if (state.programExercises.some((pe) => pe.programDayId === day.id))
      continue
    const daySessions = state.sessions
      .filter((session) => session.programDayId === day.id)
      .sort((a, b) => compareIso(a.performedOn, b.performedOn))
    const order: string[] = []
    const byExercise = new Map<string, SessionSet[]>()
    for (const session of daySessions) {
      for (const set of state.sessionSets) {
        if (set.sessionId !== session.id) continue
        if (!order.includes(set.exerciseId)) order.push(set.exerciseId)
        const list = byExercise.get(set.exerciseId) ?? []
        list.push(set)
        byExercise.set(set.exerciseId, list)
      }
    }
    for (const [sortOrder, exerciseId] of order.entries()) {
      const exSets = byExercise.get(exerciseId) ?? []
      const targetSets = Math.max(...exSets.map((set) => set.setNumber), 1)
      const targetReps = exSets.find((set) => set.reps != null)?.reps ?? 8
      missing.push({
        id: createId('pe'),
        programDayId: day.id,
        exerciseId,
        sortOrder,
        targetSets,
        targetReps,
        usesWeight: exSets.some((set) => (set.weightKg ?? 0) > 0),
        sameAsId: null,
      })
    }
  }
  return missing
}

function applySkipWeightFromHistory(state: StoreState): ProgramExercise[] {
  return state.programExercises.map((pe) => {
    if (!pe.usesWeight) return pe
    const daySessionIds = new Set(
      state.sessions
        .filter((session) => session.programDayId === pe.programDayId)
        .map((session) => session.id),
    )
    const sets = state.sessionSets.filter(
      (set) =>
        daySessionIds.has(set.sessionId) && set.exerciseId === pe.exerciseId,
    )
    if (sets.length === 0) return pe
    if (sets.some((set) => (set.weightKg ?? 0) > 0)) return pe
    return { ...pe, usesWeight: false }
  })
}

export async function ensureProfile(githubUsername: string) {
  const db = client()
  const uid = await userId()
  const { error } = await db.from('profiles').upsert({
    id: uid,
    github_username: githubUsername,
  })
  await throwIfError(error)
}

async function insertChunked(table: string, rows: object[], upsert = false) {
  if (rows.length === 0) return
  const db = client()
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100)
    const first = upsert
      ? await db.from(table).upsert(chunk)
      : await db.from(table).insert(chunk)
    if (
      table === 'program_exercises' &&
      first.error &&
      isUnknownProgramSettings(first.error.message)
    ) {
      const stripped = chunk.map(withoutSameAs)
      const retry = await db.from(table).insert(stripped)
      if (retry.error && isUnknownUsesWeight(retry.error.message)) {
        const { error } = await db
          .from(table)
          .insert(stripped.map(withoutUsesWeight))
        await throwIfError(error)
        continue
      }
      await throwIfError(retry.error)
      continue
    }
    if (
      table === 'program_exercises' &&
      first.error &&
      isUnknownUsesWeight(first.error.message)
    ) {
      const stripped = chunk.map(withoutUsesWeight)
      const retry = await db.from(table).insert(stripped)
      if (retry.error && isUnknownProgramSettings(retry.error.message)) {
        const { error } = await db
          .from(table)
          .insert(stripped.map(withoutSameAs))
        await throwIfError(error)
        continue
      }
      await throwIfError(retry.error)
      continue
    }
    if (
      table === 'programs' &&
      first.error &&
      isUnknownProgramSettings(first.error.message)
    ) {
      const { error } = await db
        .from(table)
        .insert(chunk.map(withoutProgramFlags))
      await throwIfError(error)
      continue
    }
    if (
      table === 'program_days' &&
      first.error &&
      isUnknownWeekday(first.error.message)
    ) {
      const { error } = await db.from(table).insert(chunk.map(withoutWeekday))
      await throwIfError(error)
      continue
    }
    await throwIfError(first.error)
  }
}

async function updateProgramExerciseRow(
  id: string,
  patch: Record<string, unknown>,
) {
  const db = client()
  const first = await db.from('program_exercises').update(patch).eq('id', id)
  if (first.error && isUnknownUsesWeight(first.error.message)) {
    const { error } = await db
      .from('program_exercises')
      .update(withoutUsesWeight(patch))
      .eq('id', id)
    await throwIfError(error)
    return
  }
  await throwIfError(first.error)
}

export async function persistProgram(program: Program) {
  const uid = await userId()
  const db = client()
  const full = await db.from('programs').insert({
    id: program.id,
    user_id: uid,
    name: program.name,
    is_active: program.isActive,
    mover_pe_ids: program.moverPeIds,
  })
  if (full.error && isUnknownProgramSettings(full.error.message)) {
    const { error } = await db
      .from('programs')
      .insert({ id: program.id, user_id: uid, name: program.name })
    await throwIfError(error)
    return
  }
  await throwIfError(full.error)
}

export async function persistActiveProgram(programId: string) {
  const uid = await userId()
  const db = client()
  const clear = await db
    .from('programs')
    .update({ is_active: false })
    .eq('user_id', uid)
  if (clear.error && isUnknownProgramSettings(clear.error.message)) {
    throw new ProgramSettingsMigrationError()
  }
  await throwIfError(clear.error)
  const { error } = await db
    .from('programs')
    .update({ is_active: true })
    .eq('id', programId)
  await throwIfError(error)
}

export async function persistMoverPeIds(programId: string, ids: string[]) {
  const { error } = await client()
    .from('programs')
    .update({ mover_pe_ids: ids.slice(0, 4) })
    .eq('id', programId)
  if (error && isUnknownProgramSettings(error.message)) {
    throw new ProgramSettingsMigrationError()
  }
  await throwIfError(error)
}

export async function persistDay(day: ProgramDay) {
  const uid = await userId()
  await insertChunked('program_days', [
    {
      id: day.id,
      user_id: uid,
      program_id: day.programId,
      name: day.name,
      sort_order: day.sortOrder,
      weekday: day.weekday,
    },
  ])
}

export async function persistDayWeekday(
  id: string,
  weekday: ProgramDay['weekday'],
) {
  const db = client()
  const first = await db.from('program_days').update({ weekday }).eq('id', id)
  if (first.error && isUnknownWeekday(first.error.message)) {
    throw new WeekdayMigrationError()
  }
  await throwIfError(first.error)
}

export async function persistSessionDates(
  updates: Array<{ id: string; performedOn: string }>,
) {
  const db = client()
  for (const row of updates) {
    const { error } = await db
      .from('sessions')
      .update({ performed_on: dateIso(row.performedOn) })
      .eq('id', row.id)
    await throwIfError(error)
  }
}

export async function persistRenameProgram(id: string, name: string) {
  const { error } = await client()
    .from('programs')
    .update({ name })
    .eq('id', id)
  await throwIfError(error)
}

export async function persistRemoveProgram(id: string) {
  const { error } = await client().from('programs').delete().eq('id', id)
  await throwIfError(error)
}

export async function persistRenameDay(id: string, name: string) {
  const { error } = await client()
    .from('program_days')
    .update({ name })
    .eq('id', id)
  await throwIfError(error)
}

export async function persistRemoveDay(id: string) {
  const { error } = await client().from('program_days').delete().eq('id', id)
  await throwIfError(error)
}

export async function persistDayOrder(
  updates: Array<{ id: string; sortOrder: number }>,
) {
  const db = client()
  for (const row of updates) {
    const { error } = await db
      .from('program_days')
      .update({ sort_order: row.sortOrder })
      .eq('id', row.id)
    await throwIfError(error)
  }
}

export async function persistExercise(exercise: Exercise) {
  const uid = await userId()
  const { error } = await client()
    .from('exercises')
    .insert({
      id: exercise.id,
      user_id: uid,
      name: exercise.name,
      muscle_group: exercise.muscleGroup ?? null,
    })
  await throwIfError(error)
}

export async function persistProgramExercise(row: ProgramExercise) {
  const uid = await userId()
  await insertChunked('program_exercises', [
    {
      id: row.id,
      user_id: uid,
      program_day_id: row.programDayId,
      exercise_id: row.exerciseId,
      sort_order: row.sortOrder,
      target_sets: row.targetSets,
      target_reps: row.targetReps,
      uses_weight: row.usesWeight,
      same_as_id: row.sameAsId,
    },
  ])
}

export async function persistProgramExerciseSameAs(
  id: string,
  sameAsId: string | null,
) {
  const { error } = await client()
    .from('program_exercises')
    .update({ same_as_id: sameAsId })
    .eq('id', id)
  if (error && isUnknownProgramSettings(error.message)) {
    throw new ProgramSettingsMigrationError()
  }
  await throwIfError(error)
}

export async function persistSession(session: Session) {
  const uid = await userId()
  const { error } = await client().from('sessions').upsert({
    id: session.id,
    user_id: uid,
    program_day_id: session.programDayId,
    performed_on: session.performedOn,
    status: session.status,
  })
  await throwIfError(error)
}

export async function persistSets(sets: SessionSet[]) {
  if (sets.length === 0) return
  const uid = await userId()
  await insertChunked(
    'session_sets',
    sets.map((set) => ({
      id: set.id,
      user_id: uid,
      session_id: set.sessionId,
      exercise_id: set.exerciseId,
      set_number: Math.round(set.setNumber),
      reps: set.reps == null ? null : Math.round(set.reps),
      weight_kg: set.weightKg,
    })),
    true,
  )
}

export async function persistSessionStatus(
  sessionId: string,
  status: SessionStatus,
) {
  const { error } = await client()
    .from('sessions')
    .update({ status })
    .eq('id', sessionId)
  await throwIfError(error)
}

export async function persistSessionDate(
  sessionId: string,
  performedOn: string,
) {
  const { error } = await client()
    .from('sessions')
    .update({ performed_on: dateIso(performedOn) })
    .eq('id', sessionId)
  await throwIfError(error)
}

export async function persistSetPatch(
  setId: string,
  patch: { reps?: number | null; weightKg?: number | null },
) {
  const row: { reps?: number | null; weight_kg?: number | null } = {}
  if ('reps' in patch) {
    row.reps = patch.reps == null ? null : Math.round(patch.reps)
  }
  if ('weightKg' in patch) row.weight_kg = patch.weightKg
  const { error } = await client()
    .from('session_sets')
    .update(row)
    .eq('id', setId)
  await throwIfError(error)
}

export async function persistRemoveSession(sessionId: string) {
  const { error } = await client().from('sessions').delete().eq('id', sessionId)
  await throwIfError(error)
}

export async function persistRemoveSet(setId: string) {
  const { error } = await client().from('session_sets').delete().eq('id', setId)
  await throwIfError(error)
}

export async function persistSetNumbers(
  rows: Array<{ id: string; setNumber: number }>,
) {
  const db = client()
  for (const row of rows) {
    const { error } = await db
      .from('session_sets')
      .update({ set_number: row.setNumber })
      .eq('id', row.id)
    await throwIfError(error)
  }
}

async function uniqueSessionDates(state: StoreState): Promise<StoreState> {
  const changes = spreadDuplicateDates(state.sessions, state.programDays)
  if (changes.length === 0) return state
  await persistSessionDates(
    changes.map((change) => ({
      id: change.sessionId,
      performedOn: change.to,
    })),
  )
  const next = new Map(
    changes.map((change) => [change.sessionId, change.to] as const),
  )
  return {
    ...state,
    sessions: state.sessions.map((session) => {
      const performedOn = next.get(session.id)
      return performedOn ? { ...session, performedOn } : session
    }),
  }
}

async function dropStaleInProgress(state: StoreState): Promise<StoreState> {
  const today = todayIso()
  const stale = state.sessions.filter(
    (session) =>
      session.status === 'in_progress' &&
      compareIso(session.performedOn, today) < 0,
  )
  if (stale.length === 0) return state
  for (const session of stale) {
    await persistRemoveSession(session.id)
  }
  const staleIds = new Set(stale.map((session) => session.id))
  return {
    ...state,
    sessions: state.sessions.filter((session) => !staleIds.has(session.id)),
    sessionSets: state.sessionSets.filter(
      (set) => !staleIds.has(set.sessionId),
    ),
  }
}

async function ensureTodaySessionSets(state: StoreState): Promise<StoreState> {
  const today = todayIso()
  const live = state.sessions.filter(
    (session) =>
      session.status === 'in_progress' &&
      isSameIsoDay(session.performedOn, today),
  )
  const added: SessionSet[] = []
  let sessionSets = state.sessionSets
  for (const session of live) {
    if (sessionSets.some((set) => set.sessionId === session.id)) continue
    const dayExercises = state.programExercises
      .filter((pe) => pe.programDayId === session.programDayId)
      .sort((a, b) => a.sortOrder - b.sortOrder)
    const restored = dayExercises.flatMap((pe) =>
      Array.from({ length: Math.max(pe.targetSets, 1) }, (_, i) => ({
        id: createId('set'),
        sessionId: session.id,
        exerciseId: pe.exerciseId,
        setNumber: i + 1,
        reps: null,
        weightKg: null,
      })),
    )
    added.push(...restored)
    sessionSets = [...sessionSets, ...restored]
  }
  if (added.length > 0) await persistSets(added)
  return added.length === 0 ? state : { ...state, sessionSets }
}

async function dropEmptyDoneSessions(state: StoreState): Promise<StoreState> {
  const filledIds = new Set(
    state.sessionSets.filter(isFilledSet).map((set) => set.sessionId),
  )
  const empty = state.sessions.filter(
    (session) => session.status === 'done' && !filledIds.has(session.id),
  )
  if (empty.length === 0) return state
  for (const session of empty) {
    await persistRemoveSession(session.id)
  }
  const emptyIds = new Set(empty.map((session) => session.id))
  return {
    ...state,
    sessions: state.sessions.filter((session) => !emptyIds.has(session.id)),
    sessionSets: state.sessionSets.filter(
      (set) => !emptyIds.has(set.sessionId),
    ),
  }
}

export async function persistRenameExercise(exerciseId: string, name: string) {
  const { error } = await client()
    .from('exercises')
    .update({ name })
    .eq('id', exerciseId)
  await throwIfError(error)
}

export async function persistRemoveProgramExercise(id: string) {
  const { error } = await client()
    .from('program_exercises')
    .delete()
    .eq('id', id)
  await throwIfError(error)
}

export async function persistProgramExerciseOrder(
  updates: Array<{ id: string; sortOrder: number }>,
) {
  const db = client()
  for (const row of updates) {
    const { error } = await db
      .from('program_exercises')
      .update({ sort_order: row.sortOrder })
      .eq('id', row.id)
    await throwIfError(error)
  }
}

export async function persistProgramExerciseTargets(
  id: string,
  targetSets: number,
  targetReps: number,
  usesWeight: boolean,
) {
  await updateProgramExerciseRow(id, {
    target_sets: targetSets,
    target_reps: targetReps,
    uses_weight: usesWeight,
  })
}

export async function persistImport(next: StoreState, previous: StoreState) {
  const uid = await userId()
  const prevProgramIds = new Set(previous.programs.map((row) => row.id))
  const prevDayIds = new Set(previous.programDays.map((row) => row.id))
  const prevExerciseIds = new Set(previous.exercises.map((row) => row.id))
  const prevSessionIds = new Set(previous.sessions.map((row) => row.id))
  const prevPeIds = new Set(previous.programExercises.map((row) => row.id))
  const prevSetById = new Map(previous.sessionSets.map((row) => [row.id, row]))

  await insertChunked(
    'programs',
    next.programs
      .filter((row) => !prevProgramIds.has(row.id))
      .map((row) => ({
        id: row.id,
        user_id: uid,
        name: row.name,
        is_active: row.isActive,
        mover_pe_ids: row.moverPeIds,
      })),
  )
  await insertChunked(
    'program_days',
    next.programDays
      .filter((row) => !prevDayIds.has(row.id))
      .map((row) => ({
        id: row.id,
        user_id: uid,
        program_id: row.programId,
        name: row.name,
        sort_order: row.sortOrder,
        weekday: row.weekday,
      })),
  )
  await insertChunked(
    'exercises',
    next.exercises
      .filter((row) => !prevExerciseIds.has(row.id) && row.name.trim() !== '')
      .map((row) => ({
        id: row.id,
        user_id: uid,
        name: row.name,
        muscle_group: row.muscleGroup ?? null,
      })),
  )
  await insertChunked(
    'program_exercises',
    next.programExercises
      .filter((row) => !prevPeIds.has(row.id))
      .map((row) => ({
        id: row.id,
        user_id: uid,
        program_day_id: row.programDayId,
        exercise_id: row.exerciseId,
        sort_order: row.sortOrder,
        target_sets: row.targetSets,
        target_reps: row.targetReps,
        uses_weight: row.usesWeight,
        same_as_id: row.sameAsId,
      })),
  )
  const db = client()
  for (const row of next.programExercises) {
    if (!prevPeIds.has(row.id)) continue
    const prev = previous.programExercises.find((pe) => pe.id === row.id)
    if (
      prev &&
      prev.sortOrder === row.sortOrder &&
      prev.targetSets === row.targetSets &&
      prev.targetReps === row.targetReps &&
      prev.usesWeight === row.usesWeight
    ) {
      continue
    }
    await updateProgramExerciseRow(row.id, {
      sort_order: row.sortOrder,
      target_sets: row.targetSets,
      target_reps: row.targetReps,
      uses_weight: row.usesWeight,
    })
  }
  const sessionIdsWithSets = new Set(
    next.sessionSets.filter(isFilledSet).map((set) => set.sessionId),
  )
  await insertChunked(
    'sessions',
    next.sessions
      .filter(
        (row) => !prevSessionIds.has(row.id) && sessionIdsWithSets.has(row.id),
      )
      .map((row) => ({
        id: row.id,
        user_id: uid,
        program_day_id: row.programDayId,
        performed_on: row.performedOn,
        status: row.status,
      })),
  )

  const newSets: object[] = []
  for (const set of next.sessionSets) {
    const prev = prevSetById.get(set.id)
    if (!prev) {
      newSets.push({
        id: set.id,
        user_id: uid,
        session_id: set.sessionId,
        exercise_id: set.exerciseId,
        set_number: Math.round(set.setNumber),
        reps: set.reps == null ? null : Math.round(set.reps),
        weight_kg: set.weightKg,
      })
      continue
    }
    if (prev.reps === set.reps && prev.weightKg === set.weightKg) continue
    const { error } = await db
      .from('session_sets')
      .update({
        reps: set.reps == null ? null : Math.round(set.reps),
        weight_kg: set.weightKg,
      })
      .eq('id', set.id)
    await throwIfError(error)
  }
  await insertChunked('session_sets', newSets)
}
