/**
 * Raaka program.json → kanoninen Program. KORVAA programAdapter.js:n.
 * Ei teeskentele vanhaa skeemaa — tuottaa puhtaan domain-mallin.
 */
import type { RawProgram, RawExerciseT } from './programSchema'
import { parseProgram } from './programSchema'
import { buildSupersetGroups } from './supersets'
import type { Day, Exercise, LoadKind, Program, WeekPlan } from './types'

function deriveMesoNames(raw: string): { meso: string; mesoCode: string } {
  const t = raw.trim()
  if (/^M\s*\d/.test(t)) {
    // "M4/26" → meso "Meso 4/26", code "M4/26"
    return { meso: `Meso ${t.slice(1).trim()}`, mesoCode: `M${t.slice(1).trim()}` }
  }
  // "Meso 4/26" → code "M4/26"
  const tail = t.replace(/^Meso\s*/i, '')
  return { meso: t, mesoCode: `M${tail}` }
}

function lisapainoFlag(ex: RawExerciseT): boolean {
  return ex.lisapaino ?? ex['lisäpaino'] ?? false
}

function toLoad(ex: RawExerciseT): LoadKind {
  if (ex.raskas_kg == null) return { kind: 'bodyweight' }
  if (lisapainoFlag(ex)) return { kind: 'bodyweight_plus', addKg: ex.raskas_kg }
  return { kind: 'external', kg: ex.raskas_kg }
}

function normalizeExercise(ex: RawExerciseT): Exercise {
  return {
    id: ex.id,
    name: ex.nimi,
    role: ex.tyyppi,
    load: toLoad(ex),
    repsMin: ex.toistot_min,
    repsMax: ex.toistot_max,
    baseSets: ex.setteja,
    supersetPartner: ex.superset_pari ?? null,
  }
}

function normalizeRaw(raw: RawProgram): Program {
  const { meso, mesoCode } = deriveMesoNames(raw.meso)

  const weeks: WeekPlan[] = raw.rir_per_viikko.map((rir, i) => ({
    index: i,
    rir,
    sets: raw.setteja_per_viikko?.[i] ?? null,
  }))

  const dayKeys = Object.keys(raw.paivat).sort()
  const days: Day[] = dayKeys.map((dk, index) => {
    const exercises = raw.paivat[dk]!.liikkeet.map(normalizeExercise)
    return { id: dk, index, exercises, groups: buildSupersetGroups(exercises) }
  })

  return { meso, mesoCode, weekCount: raw.viikot, weeks, days }
}

/**
 * Validoi + normalisoi yhdessä. Palauttaa joko Programin tai virhelistan.
 */
export function loadProgram(data: unknown):
  | { ok: true; program: Program }
  | { ok: false; errors: string[] } {
  const parsed = parseProgram(data)
  if (!parsed.ok) return parsed
  return { ok: true, program: normalizeRaw(parsed.raw) }
}
