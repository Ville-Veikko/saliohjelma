import type { Exercise, LoadKind, Program } from './types'
import { extraSet } from './plan'

export function setsForWeek(program: Program, weekIndex: number, ex: Exercise): number {
  return ex.baseSets + extraSet(ex.role === 'paalliike', program.weekCount, weekIndex)
}

export const fmtKg = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')

/** "80 kg" | "+7,5 kg" | "oma paino" */
export function kgLabel(load: LoadKind, kg: number): string {
  if (load.kind === 'external') return `${fmtKg(kg)} kg`
  return load.kind === 'bodyweight' || kg === 0 ? 'oma paino' : `+${fmtKg(kg)} kg`
}

/** Suunniteltu paino ilman kehonpainoa. */
export function baseKg(load: LoadKind): number {
  return load.kind === 'external' ? load.kg : load.kind === 'bodyweight_plus' ? load.addKg : 0
}

export const isLoadEditable = (load: LoadKind) => load.kind !== 'bodyweight'
