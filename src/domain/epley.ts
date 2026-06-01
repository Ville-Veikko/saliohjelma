/**
 * Epley 1RM -arvio: kg × (1 + toistot / 30). Säilytetty nykylogiikka.
 */
export function epley(kg: number, reps: number): number | null {
  if (!kg || !reps || reps < 1) return null
  return Math.round(kg * (1 + reps / 30) * 10) / 10
}

export type StepperColor = 'color-pending' | 'color-target' | 'color-above' | 'color-below'

/** Stepper-numeron väriluokka suhteessa tavoiteväliin. */
export function stepperColor(
  val: number,
  rMin: number,
  rMax: number,
  isPending: boolean,
): StepperColor {
  if (isPending) return 'color-pending'
  if (Number.isNaN(val)) return 'color-pending'
  if (val >= rMin && val <= rMax) return 'color-target'
  return val > rMax ? 'color-above' : 'color-below'
}
