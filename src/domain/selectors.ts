/**
 * Johdetut arvot domain-mallista. Keskittää kg-laskennan ja settimäärän
 * yhteen paikkaan (korvaa hajallaan olleet kg==='bw' / lisapaino -haarat).
 */
import type { Exercise, LoadKind, Program } from './types'

/** Viikon settimäärä: setteja_per_viikko ohittaa liikkeen baseSets. */
export function setsForWeek(program: Program, weekIndex: number, ex: Exercise): number {
  return program.weeks[weekIndex]?.sets ?? ex.baseSets
}

/** Todellinen kuorma 1RM-laskentaan (lisää kehonpaino tarvittaessa). null jos bw ilman painoa. */
export function effectiveKg(load: LoadKind, bodyweight: number | null): number | null {
  switch (load.kind) {
    case 'external':
      return load.kg
    case 'bodyweight':
      return bodyweight
    case 'bodyweight_plus':
      return bodyweight != null ? bodyweight + load.addKg : null
  }
}

/** Näyttölabel: "80 kg" | "bw" | "+7.5 kg". */
export function loadLabel(load: LoadKind): string {
  switch (load.kind) {
    case 'external':
      return `${load.kg} kg`
    case 'bodyweight':
      return 'bw'
    case 'bodyweight_plus':
      return `+${load.addKg} kg`
  }
}

/** Ohjelman kg-perusarvo stepperin pohjaksi (ilman kehonpainoa). 0 jos puhdas bw. */
export function baseKg(load: LoadKind): number {
  switch (load.kind) {
    case 'external':
      return load.kg
    case 'bodyweight':
      return 0
    case 'bodyweight_plus':
      return load.addKg
  }
}

/** Voiko käyttäjä muokata painoa? (puhtaalla bw-liikkeellä ei) */
export function isLoadEditable(load: LoadKind): boolean {
  return load.kind !== 'bodyweight'
}

/** Uniikit pääliikkeiden nimet ohjelmasta — korvaa kovakoodatun MAIN_LIFTS. */
export function mainLifts(program: Program): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const day of program.days) {
    for (const ex of day.exercises) {
      if (ex.role === 'paalliike' && !seen.has(ex.name)) {
        seen.add(ex.name)
        out.push(ex.name)
      }
    }
  }
  return out
}

/** Hae liike id:llä mistä tahansa päivästä. */
export function findExercise(program: Program, exerciseId: string): Exercise | null {
  for (const day of program.days) {
    const ex = day.exercises.find(e => e.id === exerciseId)
    if (ex) return ex
  }
  return null
}
