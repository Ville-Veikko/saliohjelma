/**
 * Kanoninen domain-malli. Johdetaan suoraan program.json:sta normalizeProgram:lla.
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
  id: ExerciseId
  name: string
  role: ExerciseRole
  load: LoadKind
  repsMin: number
  repsMax: number
  baseSets: number                 // liikkeen oma setteja (fallback kun viikolla ei sets-arvoa)
  supersetPartner: ExerciseId | null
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
  sets: number | null              // setteja_per_viikko[i]; null → käytä exercise.baseSets
}

export interface Program {
  meso: string                     // kanoninen "Meso 4/26" (Sheets-yhteensopiva)
  mesoCode: string                 // "M4/26" (graafien label)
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
  backoff: SetEntry | null
}

export interface WorkoutSession {
  meso: string
  weekIndex: number
  dayIndex: number
  activeExerciseId: ExerciseId
  results: ExerciseResult[]
  startedAt: string                // ISO
}

// ── Historia-portti (progression riippuu vain tästä, ei api-kerroksesta) ──

/**
 * Normalisoitu Sheets-historia. api/normalizeHistory toteuttaa tämän.
 * Avain (week,day,exerciseName) → toteutuneet toistot. Nimi (ei id) koska
 * eri mesoissa id vaihtuu mutta nimi on pysyvä.
 */
export interface WorkoutHistory {
  getSetReps(weekIndex: number, dayIndex: number, exerciseName: string, setIndex: number): number | null
  getBoReps(weekIndex: number, dayIndex: number, exerciseName: string): number | null
}
