import { describe, it, expect } from 'vitest'
import { getSetTarget, getBoTarget, getDisplayRange } from './progression'
import type { WorkoutHistory } from './types'

/** Pieni in-memory historia testeihin. */
function makeHistory(
  sets: Record<string, (number | null)[]>, // key `${week}_${day}_${name}` → per-setti
  bos: Record<string, number | null> = {},
): WorkoutHistory {
  return {
    getSetReps: (w, d, name, s) => sets[`${w}_${d}_${name}`]?.[s] ?? null,
    getBoReps: (w, d, name) => bos[`${w}_${d}_${name}`] ?? null,
  }
}

describe('getSetTarget', () => {
  it('V1 palauttaa baselinen (kalibrointi)', () => {
    const h = makeHistory({})
    expect(getSetTarget({ history: h, exerciseName: 'X', weekIndex: 0, dayIndex: 0, setIndex: 0, baseline: 15 })).toBe(15)
  })

  it('käyttäjän esimerkki: V1 S1=12 S2=10 → V2 S1=13 S2=11', () => {
    const h = makeHistory({ '0_0_X': [12, 10] })
    expect(getSetTarget({ history: h, exerciseName: 'X', weekIndex: 1, dayIndex: 0, setIndex: 0, baseline: 10 })).toBe(13)
    expect(getSetTarget({ history: h, exerciseName: 'X', weekIndex: 1, dayIndex: 0, setIndex: 1, baseline: 10 })).toBe(11)
  })

  it('ilman dataa: fallback baseline + weekIndex', () => {
    const h = makeHistory({})
    expect(getSetTarget({ history: h, exerciseName: 'X', weekIndex: 3, dayIndex: 0, setIndex: 0, baseline: 10 })).toBe(13)
  })

  it('null historia ei kaadu', () => {
    expect(getSetTarget({ history: null, exerciseName: 'X', weekIndex: 2, dayIndex: 0, setIndex: 0, baseline: 8 })).toBe(10)
  })
})

describe('getBoTarget', () => {
  it('V2 = V1 bo + 1', () => {
    const h = makeHistory({}, { '0_0_X': 8 })
    expect(getBoTarget({ history: h, exerciseName: 'X', weekIndex: 1, dayIndex: 0, baseline: 6 })).toBe(9)
  })
})

describe('getDisplayRange', () => {
  it('siirtyy +weekIndex per viikko', () => {
    expect(getDisplayRange(15, 20, 0)).toEqual({ min: 15, max: 20 })
    expect(getDisplayRange(15, 20, 2)).toEqual({ min: 17, max: 22 })
  })
})
