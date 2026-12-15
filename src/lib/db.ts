import Dexie, { type EntityTable } from 'dexie'

export type Unit = 'lb' | 'kg'
export type Equipment = 'machine' | 'dumbbell' | 'cable' | 'barbell' | 'bodyweight'
export type SessionType = 'upper' | 'lower' | 'other'
export type RestCategory = 'heavy' | 'moderate' | 'isolation'
export type ExerciseKind = 'compound-lower' | 'compound-upper' | 'machine' | 'isolation'

export interface Exercise {
  id?: number
  name: string
  equipment: Equipment
  kind: ExerciseKind
  /** Smallest loadable jump, in `stepUnit`. */
  step: number
  stepUnit: Unit
  /** Where to begin the first time, in `stepUnit`. Used only until the Exercise has history. */
  startWeight?: number
  repMin: number
  repMax: number
  restCategory: RestCategory
  muscle?: string
  bodyAreas: string[]
}

export interface RoutineEntry {
  exerciseId: number
  targetSets: number
  repMin: number
  repMax: number
  restCategory: RestCategory
}

export interface Routine {
  id?: number
  sessionType: SessionType
  /** What the lifter calls it, e.g. "Upper B". Older Routines have none and show as their Session type. */
  name?: string
  entries: RoutineEntry[]
}

export interface SetValue {
  weight: number
  unit: Unit
  reps: number
  at: number
}

export interface SessionSet {
  id: string
  exerciseId: number
  weight: number
  unit: Unit
  reps: number
  warmup: boolean
  at: number
  /** Superseded values, oldest first. Set only by an explicit Correction. */
  prev?: SetValue[]
  chips?: string[]
  note?: string
}

export interface Session {
  id?: number
  date: string
  type: SessionType
  location: string
  trainer: boolean
  timer: boolean
  startedAt: number
  closedAt?: number
  /** Set when a closed Session is reopened, so auto-close counts from then rather than the last Set. */
  reopenedAt?: number
  /** Exercises in the order planned or worked. */
  /** The Routine this Session started from. Absent on Sessions logged before Routines were named. */
  routineId?: number
  exerciseIds: number[]
  sets: SessionSet[]
  exerciseChips?: Record<number, string[]>
  exerciseNotes?: Record<number, string>
  /** Per-Location baseline answers: `${exerciseId}` -> 'same' | 'new'. */
  baselineAnswers?: Record<number, 'same' | 'new'>
  nextTargets?: { exerciseId: number; text: string }[]
  /** Set on imported legacy Sessions so re-importing the same export skips them. */
  legacyKey?: string
}

export interface PainFlag {
  id?: number
  exerciseId: number
  bodyArea?: string
  severity: 'sharp' | 'dull'
  action: 'stop' | 'continue'
  createdAt: number
  resolvedAt?: number
}

export interface SuggestionLogEntry {
  id?: number
  sessionId: number
  exerciseId: number
  stage: string
  rule: string
  suggested: unknown
  actual?: unknown
}

/** One body weight reading per date, always in pounds. */
export interface BodyWeight {
  date: string
  weightLb: number
}

export interface Setting {
  key: string
  value: unknown
}

/** A deleted thing, kept as the rows it removed or changed so it can be put back. */
export interface TrashEntry {
  id?: number
  label: string
  deletedAt: number
  rows: {
    exercises?: Exercise[]
    routines?: Routine[]
    sessions?: Session[]
    painFlags?: PainFlag[]
    suggestionLog?: SuggestionLogEntry[]
    bodyWeights?: BodyWeight[]
  }
}

/** The backup file format version. The Dexie schema version can move ahead of it for tables backups skip. */
export const SCHEMA_VERSION = 1

export class WorkoutDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  routines!: EntityTable<Routine, 'id'>
  sessions!: EntityTable<Session, 'id'>
  painFlags!: EntityTable<PainFlag, 'id'>
  suggestionLog!: EntityTable<SuggestionLogEntry, 'id'>
  settings!: EntityTable<Setting, 'key'>
  trash!: EntityTable<TrashEntry, 'id'>
  bodyWeights!: EntityTable<BodyWeight, 'date'>

  constructor(name = 'workout') {
    super(name)
    const v1 = {
      exercises: '++id, name, equipment',
      routines: '++id, sessionType',
      sessions: '++id, date, type, closedAt',
      painFlags: '++id, exerciseId, bodyArea, resolvedAt',
      suggestionLog: '++id, sessionId, exerciseId',
      settings: 'key',
    }
    this.version(1).stores(v1)
    const v2 = { ...v1, trash: '++id, deletedAt' }
    this.version(2).stores(v2)
    this.version(3).stores({ ...v2, bodyWeights: 'date' })
  }
}

export const db = new WorkoutDB()
