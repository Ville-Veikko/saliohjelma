/**
 * Tavoitteet: 1. viikolla toistoalueen yläraja, sen jälkeen edellisen viikon
 * toteutunut +1. Alue siirtyy viikoittain yhden toiston, ja tavoite pysyy sen sisällä.
 */
import type { Exercise, WorkoutHistory } from './types'
import { baseKg } from './selectors'

export function repRange(ex: Exercise, weekIndex: number): { min: number; max: number } {
  return { min: ex.repsMin + weekIndex, max: ex.repsMax + weekIndex }
}

export function getSetTarget(history: WorkoutHistory, ex: Exercise, weekIndex: number, dayId: string, setIndex: number, kg: number): number {
  const { min, max } = repRange(ex, weekIndex)
  if (weekIndex === 0) return max
  const w = weekIndex - 1
  const prev = history.getSetReps(w, dayId, ex.ex, setIndex)
  if (prev == null) return max
  // Painon noustua edellisviikon toistot eivät ole vertailukelpoisia
  const prevKg = history.getKg(w, dayId, ex.ex)
  if (prevKg != null && kg > prevKg) return min
  return Math.max(1, Math.min(max, prev + 1))
}

/** Työpaino: viimeksi samassa mesossa ja päivässä käytetty, muuten suunniteltu. */
export function workingKg(history: WorkoutHistory, ex: Exercise, weekIndex: number, dayId: string): number {
  for (let w = weekIndex - 1; w >= 0; w--) {
    const kg = history.getKg(w, dayId, ex.ex)
    if (kg != null) return kg
  }
  return baseKg(ex.load)
}
