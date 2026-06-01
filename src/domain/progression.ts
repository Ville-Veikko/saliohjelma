/**
 * RIR-progressio. Säilytetty logiikka, mutta lukee WorkoutHistory-portista
 * (Sheets-historia), EI localStoragesta — joka tyhjenee tallennuksen jälkeen.
 *
 *   V1 = kalibrointi → baseline
 *   V2+ = edellisen viikon saman setin toteutunut +1, tai edellinen tavoite +1
 */
import type { WorkoutHistory } from './types'

export interface ProgressionArgs {
  history: WorkoutHistory | null
  exerciseName: string
  weekIndex: number
  dayIndex: number
}

/** Per-setti toistotavoite. */
export function getSetTarget(
  args: ProgressionArgs & { setIndex: number; baseline: number },
): number {
  const { history, exerciseName, weekIndex, dayIndex, setIndex, baseline } = args
  if (weekIndex === 0) return baseline
  let target = baseline
  for (let w = 0; w < weekIndex; w++) {
    const actual = history?.getSetReps(w, dayIndex, exerciseName, setIndex) ?? null
    target = actual != null ? actual + 1 : target + 1
  }
  return target
}

/** Back-off toistotavoite (sama logiikka). */
export function getBoTarget(args: ProgressionArgs & { baseline: number }): number {
  const { history, exerciseName, weekIndex, dayIndex, baseline } = args
  if (weekIndex === 0) return baseline
  let target = baseline
  for (let w = 0; w < weekIndex; w++) {
    const actual = history?.getBoReps(w, dayIndex, exerciseName) ?? null
    target = actual != null ? actual + 1 : target + 1
  }
  return target
}

/** Yleistavoiteen range info-boxiin: siirtyy +weekIndex per viikko. */
export function getDisplayRange(
  baselineMin: number,
  baselineMax: number,
  weekIndex: number,
): { min: number; max: number } {
  return { min: baselineMin + weekIndex, max: baselineMax + weekIndex }
}
