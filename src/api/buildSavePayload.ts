/**
 * WorkoutSession → Apps Scriptin tallennuspayload. Kenttänimet (suun_toistot,
 * set{n}_kg ...) elävät VAIN täällä — yksi totuuslähde Sheets-tallennukselle.
 */
import type { LoadKind, Program, WorkoutSession } from '../domain/types'
import { entryReps, entryKg } from '../domain/results'

export interface SavePayloadTulos {
  liike: string
  raskas_kg: number | null
  suun_toistot: number
  set1: number | null
  set1_kg: number | null
  set2: number | null
  set2_kg: number | null
  set3: number | null
  set3_kg: number | null
  set4: number | null
  set4_kg: number | null
  set5: number | null
  set5_kg: number | null
  bo: number | null
}

export interface SavePayload {
  viikko: number
  paiva: string
  meso: string
  rir: number
  tulokset: SavePayloadTulos[]
}

/** Ohjelman suunniteltu kg Sheetsiin (ilman kehonpainoa) — vastaa raskas_kg-kenttää. */
function plannedKg(load: LoadKind): number | null {
  switch (load.kind) {
    case 'external':
      return load.kg
    case 'bodyweight':
      return null
    case 'bodyweight_plus':
      return load.addKg
  }
}

export function buildSavePayload(program: Program, session: WorkoutSession): SavePayload {
  const { weekIndex, dayIndex } = session
  const day = program.days[dayIndex]!
  const week = program.weeks[weekIndex]!

  const tulokset: SavePayloadTulos[] = day.exercises.map(ex => {
    const result = session.results.find(r => r.exerciseId === ex.id)
    const sets = result?.sets ?? []
    const reps = (i: number) => entryReps(sets[i] ?? null)
    const kg = (i: number) => entryKg(sets[i] ?? null)
    return {
      liike: ex.name,
      raskas_kg: plannedKg(ex.load),
      suun_toistot: ex.repsMin,
      set1: reps(0), set1_kg: kg(0),
      set2: reps(1), set2_kg: kg(1),
      set3: reps(2), set3_kg: kg(2),
      set4: reps(3), set4_kg: kg(3),
      set5: reps(4), set5_kg: kg(4),
      bo: entryReps(result?.backoff ?? null),
    }
  })

  return {
    viikko: weekIndex + 1,
    paiva: `Day ${dayIndex + 1}`,
    meso: program.meso,
    rir: week.rir,
    tulokset,
  }
}
