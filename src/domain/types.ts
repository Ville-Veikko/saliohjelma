/**
 * Kanoninen domain-malli. Johdetaan suunnitelmasta (plan.ts, toProgram).
 * Komponentit näkevät VAIN nämä tyypit — ei raakaa JSONia, ei adapteria.
 */

export type ExerciseId = string
export type ExerciseRole = 'paalliike' | 'lisaliike'

/**
 * Miten liikkeen kuorma käsitellään. Korvaa kolme erillistä lippua
 * (kg==='bw', lisapaino, raskas_kg===null) yhdellä diskriminoidulla unionilla.
 */
export type LoadKind =
  | { kind: 'external'; kg: number }            // tanko/kone, esim. Penkki 80
  | { kind: 'bodyweight' }                       // puhdas oma paino (raskas_kg===null)
  | { kind: 'bodyweight_plus'; addKg: number }   // lisäpaino kehon päälle, esim. Leuat +7.5

export interface Exercise {
  id: ExerciseId                   // paikka ohjelmassa
  ex: string                       // liikepankin id, pysyvä mesosta toiseen
  name: string
  role: ExerciseRole
  load: LoadKind
  step: number                     // painon askel, kg
  repsMin: number
  repsMax: number
  baseSets: number
}

/** 1 tai 2 liikettä; esilaskettu normalisoinnissa. */
export interface SupersetGroup {
  exerciseIds: ExerciseId[]
}

export interface Day {
  id: string                       // "D1"
  index: number                    // 0-pohjainen
  exercises: Exercise[]
  groups: SupersetGroup[]
}

export interface WeekPlan {
  index: number                    // 0-pohjainen
  rir: number
}

export interface Program {
  meso: string                     // kanoninen "Meso 4/26" (Sheets-yhteensopiva)
  weekCount: number
  weeks: WeekPlan[]
  days: Day[]
}

// ── Treenin tulokset (kesken oleva sessio) ────────────────────────────────

export type SetEntry =
  | { status: 'pending' }
  | { status: 'done'; reps: number; kg: number }
  | { status: 'skipped' }

export interface ExerciseResult {
  exerciseId: ExerciseId           // id, EI indeksi — kestää ohjelmamuutokset
  sets: SetEntry[]
  kg: number | null                // treenissä vaihdettu työpaino, null = ohjelman mukaan
}

export interface WorkoutSession {
  meso: string
  weekIndex: number
  dayId: string
  activeExerciseId: ExerciseId
  results: ExerciseResult[]
  startedAt: string                // ISO
}

/** Toteutuneet tulokset saman meson sisällä. Liike tunnistetaan liikepankin id:llä. */
export interface WorkoutHistory {
  getSetReps(weekIndex: number, dayId: string, ex: string, setIndex: number): number | null
  getKg(weekIndex: number, dayId: string, ex: string): number | null
  hasDay(weekIndex: number, dayId: string): boolean
}
