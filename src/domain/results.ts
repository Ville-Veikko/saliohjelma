/**
 * SetEntry-apurit YHDESSÄ paikassa (korvaa kolmessa tiedostossa toistetun
 * null|number|'skip'|{reps,kg} -käsittelyn).
 */
import type { ExerciseResult, SetEntry } from './types'

export const PENDING: SetEntry = { status: 'pending' }
export const SKIPPED: SetEntry = { status: 'skipped' }

export function doneEntry(reps: number, kg: number): SetEntry {
  return { status: 'done', reps, kg }
}

export function isDone(e: SetEntry): e is { status: 'done'; reps: number; kg: number } {
  return e.status === 'done'
}

export function isSkipped(e: SetEntry): boolean {
  return e.status === 'skipped'
}

/** Tehdyn setin toistot, muuten null. */
export function entryReps(e: SetEntry | null): number | null {
  return e && e.status === 'done' ? e.reps : null
}

/** Tehdyn setin kg, muuten null. */
export function entryKg(e: SetEntry | null): number | null {
  return e && e.status === 'done' ? e.kg : null
}

/** Onko setti "käsitelty" (done tai skipped) — edistymispalkkia varten. */
export function isHandled(e: SetEntry): boolean {
  return e.status !== 'pending'
}

/** Luo tyhjä tulosrakenne. */
export function emptyResult(exerciseId: string, setCount: number, hasBackoff: boolean): ExerciseResult {
  return {
    exerciseId,
    sets: Array.from({ length: setCount }, () => PENDING),
    backoff: hasBackoff ? PENDING : null,
  }
}
