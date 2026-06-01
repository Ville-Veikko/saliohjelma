import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadProgram } from '../domain/normalizeProgram'
import { doneEntry, PENDING, SKIPPED } from '../domain/results'
import type { Program, WorkoutSession } from '../domain/types'
import { normalizeHistory, parseHistoryKey } from './normalizeHistory'
import { buildSavePayload } from './buildSavePayload'
import { buildLiftHistory, normalizeMesoLabel } from './liftHistory'
import { HistoryResponse, EpleyResponse } from './sheetsContract'

function loadJson(rel: string) {
  return JSON.parse(readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8'))
}
const program: Program = (() => {
  const res = loadProgram(loadJson('../../public/program.json'))
  if (!res.ok) throw new Error(res.errors.join(', '))
  return res.program
})()

describe('parseHistoryKey', () => {
  it('tukee v1_Day1 ja vanhaa v1_1', () => {
    expect(parseHistoryKey('v1_Day1')).toEqual({ weekIndex: 0, dayIndex: 0 })
    expect(parseHistoryKey('v2_3')).toEqual({ weekIndex: 1, dayIndex: 2 })
    expect(parseHistoryKey('roska')).toBeNull()
  })
})

describe('normalizeHistory + WorkoutHistory-portti', () => {
  const raw = HistoryResponse.parse({
    ok: true,
    historia: {
      v1_Day1: {
        tulokset: [
          { liike: 'Penkki', raskas_kg: 80, suun_toistot: 6, set1: 8, set2: 7, set3: 6, bo: 10 },
        ],
      },
    },
  })
  const h = normalizeHistory(raw)

  it('getSetReps lukee oikean setin', () => {
    expect(h.getSetReps(0, 0, 'Penkki', 0)).toBe(8)
    expect(h.getSetReps(0, 0, 'Penkki', 2)).toBe(6)
    expect(h.getSetReps(0, 0, 'Penkki', 4)).toBeNull()
    expect(h.getSetReps(0, 0, 'Tuntematon', 0)).toBeNull()
  })
  it('getBoReps + hasDay', () => {
    expect(h.getBoReps(0, 0, 'Penkki')).toBe(10)
    expect(h.hasDay(0, 0)).toBe(true)
    expect(h.hasDay(1, 0)).toBe(false)
  })
})

describe('buildSavePayload (golden)', () => {
  it('tuottaa oikean payloadin domain-sessiosta', () => {
    const d1 = program.days[0]! // Penkki, Leg raise, Leuat, ...
    const session: WorkoutSession = {
      meso: program.meso,
      weekIndex: 0,
      dayIndex: 0,
      activeExerciseId: 'penkki',
      startedAt: '2026-06-01T00:00:00.000Z',
      results: d1.exercises.map((ex, i) => ({
        exerciseId: ex.id,
        sets: i === 0 ? [doneEntry(8, 80), doneEntry(7, 80), PENDING] : [PENDING, PENDING, PENDING],
        backoff: null,
      })),
    }
    const payload = buildSavePayload(program, session)

    expect(payload.viikko).toBe(1)
    expect(payload.paiva).toBe('Day 1')
    expect(payload.meso).toBe('Meso 4/26')
    expect(payload.rir).toBe(3)

    const penkki = payload.tulokset[0]!
    expect(penkki.liike).toBe('Penkki')
    expect(penkki.raskas_kg).toBe(80)
    expect(penkki.suun_toistot).toBe(6)
    expect(penkki.set1).toBe(8)
    expect(penkki.set1_kg).toBe(80)
    expect(penkki.set3).toBeNull()
    expect(penkki.set5).toBeNull()

    // Leuat = bodyweight_plus → raskas_kg on lisäpaino (7.5), ei null
    const leuat = payload.tulokset.find(t => t.liike === 'Leuat')!
    expect(leuat.raskas_kg).toBe(7.5)
    // Leg raise = puhdas bw → raskas_kg null
    const legRaise = payload.tulokset.find(t => t.liike === 'Leg raise')!
    expect(legRaise.raskas_kg).toBeNull()
  })

  it('skipattu setti → null toistot', () => {
    const session: WorkoutSession = {
      meso: program.meso, weekIndex: 0, dayIndex: 0, activeExerciseId: 'penkki',
      startedAt: 'x',
      results: [{ exerciseId: 'penkki', sets: [SKIPPED, PENDING, PENDING], backoff: null }],
    }
    expect(buildSavePayload(program, session).tulokset[0]!.set1).toBeNull()
  })
})

describe('buildLiftHistory — Epley-bugin korjaus (liikkeet[] → sarja)', () => {
  it('lukee sheets-epleyn liikkeet-taulukosta nimellä', () => {
    const sheetsEpley = EpleyResponse.parse({
      ok: true,
      liikkeet: [
        { nimi: 'Penkki', data: [
          { meso: 'Meso 3/26', viikko: 1, kg: 92.5, epley_max: 111 },
          { meso: 'Meso 3/26', viikko: 2, kg: 97.5, epley_max: 110.5 },
        ] },
      ],
    })
    const map = buildLiftHistory(program, 84, { sheetsEpley })
    const penkki = map.get('penkki')
    expect(penkki).toBeDefined()
    expect(penkki!.points.length).toBe(2)
    expect(Math.max(...penkki!.points.map(p => p.epley1rm))).toBe(111)
  })

  it('normalizeMesoLabel yhtenäistää muodot', () => {
    expect(normalizeMesoLabel('Meso 4/26')).toBe('M4/26')
    expect(normalizeMesoLabel(' Meso 3 / 25')).toBe('M3/25')
    expect(normalizeMesoLabel('Meso 5 / 2024')).toBe('M5/24')
    expect(normalizeMesoLabel('M3/24')).toBe('M3/24')
  })

  it('pisteet tulevat kronologisessa järjestyksessä', () => {
    const map = buildLiftHistory(program, 84, {
      workoutHistory: {
        'Meso 4/26': { viikot: 1, penkki: { V1: { raskas_kg: 80, paivat: { D1: { raskas: [6] } } } } },
        'M3/24': { viikot: 1, penkki: { V1: { raskas_kg: 70, paivat: { D1: { raskas: [8] } } } } },
      } as any,
    })
    const mesos = map.get('penkki')!.points.map(p => p.meso)
    expect(mesos).toEqual(['M3/24', 'M4/26']) // 24 ennen 26 vaikka lisäysjärjestys päinvastainen
  })

  it('workout-history.json: laskee parhaan epleyn per viikko (bw lisää kehonpainon)', () => {
    const map = buildLiftHistory(program, 84, {
      workoutHistory: {
        'M9/25': {
          viikot: 1,
          penkki: { V1: { raskas_kg: 80, paivat: { D1: { raskas: [5, 8] } } } },
          leuat: { V1: { raskas_kg: 10, paivat: { D1: { raskas: [6] } } } },
        },
      } as any,
    })
    // Penkki external: epley(80, 8) = 80*(1+8/30) = 101.3
    expect(map.get('penkki')!.points[0]!.epley1rm).toBeCloseTo(101.3, 1)
    // Leuat bodyweight_plus → kg_eff = 10 + 84 = 94; epley(94,6)=94*(1+6/30)=112.8
    expect(map.get('leuat')!.points[0]!.epley1rm).toBeCloseTo(112.8, 1)
  })
})
