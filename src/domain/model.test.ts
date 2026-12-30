import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fromRows, parseOldHistory, toRows } from '../api/archive'
import { buildLiftHistory } from '../api/liftHistory'
import { reconcile } from '../state/sessionStore'
import { CATALOG, idForOldName } from './catalog'
import { finishSession, nextWorkout } from './finish'
import { historyFor, lastSets, type LogEntry } from './log'
import { b64encode, draftFrom, makeExercise, nextMeso, planFromLink, planProblem, shouldRaise, TEMPLATE, toProgram } from './plan'
import { getSetTarget, workingKg } from './progression'
import { setsForWeek } from './selectors'
import type { WorkoutSession } from './types'

const reps = (...r: number[]) => r.map((x, i) => ({ ex: 'penkki', name: 'Penkki', n: i + 1, kg: 80, reps: x }))
const entry = (week: number, dayId: string, sets: LogEntry['sets'], id = `a${week}`): LogEntry =>
  ({ id: `${id}-${dayId}`, meso: 'Meso 4/26', week, dayId, day: Number(dayId), date: '2026-06-01', sets, synced: false })
const program = toProgram(TEMPLATE, [])
const bench = program.days[0]!.exercises[0]!

describe('suunnittelu', () => {
  it('nostaa painoa vain kun koko sarja pysyi alueella', () => {
    expect(shouldRaise(reps(8, 7, 6, 6), 6, 8)).toBe(true)
    expect(shouldRaise(reps(8, 7, 5, 4), 6, 8)).toBe(false)
    expect(shouldRaise(reps(7, 7, 7), 6, 8)).toBe(false)
  })
  it('uusi meso käyttää viimeisiä painoja ja käsipainojen askelta', () => {
    const log = [entry(3, '1', [...reps(8, 7, 6), { ex: 'sivunosto', name: 'Sivunosto', n: 1, kg: 12, reps: 19 }])]
    const d = draftFrom(TEMPLATE, log, [])
    expect(d.days[0]!.blocks[0]![0]!.kg).toBe(82.5)
    expect(d.days[0]!.blocks[2]![1]!.kg).toBe(14)
  })
  it('leukojen paino säilyy päiväkohtaisena', () => {
    const l = (kg: number, r: number[]) => r.map((x, i) => ({ ex: 'leuat', name: 'Leuat', n: i + 1, kg, reps: x }))
    const d = draftFrom(TEMPLATE, [entry(3, '1', l(7.5, [7, 6, 6])), entry(2, '3', l(0, [9, 5, 4]))], [])
    expect(d.days[0]!.blocks[1]![0]!.kg).toBe(7.5)
    expect(d.days[2]!.blocks[2]![0]!.kg).toBe(0)
  })
  it('nimeää seuraavan meson', () => {
    expect(nextMeso(['Meso 4/26'], new Date(2026, 8, 1))).toBe('Meso 5/26')
    expect(nextMeso(['Meso 4/26'], new Date(2026, 11, 30))).toBe('Meso 1/27')
    expect(nextMeso(['Meso 4/26', 'Meso 1/27'], new Date(2027, 2, 1))).toBe('Meso 2/27')
  })
  it('lisäsetti tulee vain pääliikkeisiin meson loppupuolella', () => {
    const aux = program.days[0]!.exercises[1]!
    expect([0, 1, 2, 3].map(w => setsForWeek(program, w, bench))).toEqual([3, 3, 4, 4])
    expect(setsForWeek(program, 3, aux)).toBe(3)
  })
  it('huomaa tyhjän päivän', () => {
    expect(planProblem({ ...TEMPLATE, days: [{ id: '1', blocks: [] }] })).toContain('Päivä 1')
  })
  it('lukee ohjelman linkistä ja hylkää viallisen', () => {
    const code = b64encode(JSON.stringify({ meso: 'Meso 1/27', weeks: 4, days: [[[{ ex: 'penkki', kg: 80, sets: 3, lo: 6, hi: 8 }, { ex: 'oma:Köysiveto', group: 'Selkä', kg: 20, sets: 3, lo: 10, hi: 15 }]]] }))
    const r = planFromLink(code)!
    expect(r.plan.days[0]!.blocks[0]).toHaveLength(2)
    expect(r.custom[0]).toMatchObject({ name: 'Köysiveto', group: 'Selkä' })
    expect(planFromLink('roskaa')).toBeNull()
  })
  it('liikepankin tunnisteet ovat uniikkeja', () => {
    expect(new Set(CATALOG.map(c => c.id)).size).toBe(CATALOG.length)
    expect(makeExercise('jalannosto', [], []).kg).toBe(0)
  })
})

describe('tavoitteet', () => {
  it('edellinen viikko +1, alueen sisällä', () => {
    const h = historyFor([entry(1, '1', reps(7, 6, 12))], 'Meso 4/26')
    expect(getSetTarget(h, bench, 0, '1', 0, 80)).toBe(8)
    expect(getSetTarget(h, bench, 1, '1', 0, 80)).toBe(8)
    expect(getSetTarget(h, bench, 1, '1', 2, 80)).toBe(9)
    expect(getSetTarget(h, bench, 1, '1', 0, 82.5)).toBe(7)
  })
  it('vaihdettu paino siirtyy seuraavaan viikkoon', () => {
    const h = historyFor([entry(1, '1', reps(8).map(s => ({ ...s, kg: 85 })))], 'Meso 4/26')
    expect(workingKg(h, bench, 1, '1')).toBe(85)
    expect(workingKg(h, bench, 1, '2')).toBe(80)
  })
  it('uudelleen tehty treeni korvaa vanhan tavoitteissa', () => {
    const h = historyFor([entry(1, '1', reps(5), 'a'), entry(1, '1', reps(8), 'b')], 'Meso 4/26')
    expect(h.getSetReps(0, '1', 'penkki', 0)).toBe(8)
  })
  it('löytää seuraavan treenin', () => {
    const h = historyFor([entry(1, '1', reps(8)), entry(1, '2', reps(8)), entry(1, '3', reps(8)), entry(2, '1', reps(8))], 'Meso 4/26')
    expect(nextWorkout(program, h)).toEqual({ week: 1, day: 1 })
  })
})

describe('kesken oleva treeni', () => {
  const s: WorkoutSession = {
    meso: 'Meso 4/26', weekIndex: 0, dayId: '1', activeExerciseId: bench.id, startedAt: '',
    results: [{ exerciseId: bench.id, kg: null, sets: [{ status: 'done', reps: 8, kg: 80 }, { status: 'done', reps: 7, kg: 80 }, { status: 'skipped' }] }],
  }
  it('säilyttää kirjatut setit, kun ohjelmaa muutetaan', () => {
    const r = reconcile(toProgram({ ...TEMPLATE, days: TEMPLATE.days.map(d => ({ ...d, blocks: d.blocks.map(b => b.map(e => ({ ...e, sets: 1 }))) })) }, []), s)!
    expect(r.results[0]!.sets).toHaveLength(3)
    expect(r.results).toHaveLength(9)
    expect(reconcile(toProgram({ ...TEMPLATE, days: TEMPLATE.days.slice(1) }, []), s)).toBeNull()
  })
  it('lokiin menevät vain tehdyt setit', () => {
    const e = finishSession(program, s, new Date(2026, 11, 30, 23, 30))!
    expect(e.sets.map(x => x.reps)).toEqual([8, 7])
    expect(e.date).toBe('2026-12-30')
    expect(e.id.endsWith('-1')).toBe(true)
  })
})

describe('vanha historia', () => {
  it('tunnistaa vanhat nimet ja kuormat', () => {
    expect(idForOldName('Leg raise')).toBe('jalannosto')
    expect(idForOldName('Hauiskäännöt käsipainolla')).toBe('hauis_kp')
    const [e] = parseOldHistory('Meso 4/26', { historia: { v3_Day1: { tulokset: [{ liike: 'Leuat', raskas_kg: 7.5, set1: 7, set1_kg: null, set2: null }] } } })
    expect(e).toMatchObject({ week: 3, dayId: '1', sets: [{ ex: 'leuat', kg: 7.5, reps: 7 }] })
  })
  it('laskee leukojen 1RM:n kehonpaino mukana', () => {
    const s = buildLiftHistory(84, { log: [entry(1, '1', [{ ex: 'leuat', name: 'Leuat', n: 1, kg: 7.5, reps: 7 }])] }).get('leuat')!
    expect(s.points[0]!.epley1rm).toBe(112.9)
  })
})

// ── Apps Script ajetaan sellaisenaan kevyttä Sheets-jäljitelmää vasten ──
function fakeSheets() {
  const sheets = new Map<string, unknown[][]>()
  const wrap = (name: string) => {
    const d = sheets.get(name)!
    const range = (r: number, c: number, nr = 1, nc = 1) => {
      const api = {
        getRow: () => r,
        getValue: () => d[r - 1]?.[c - 1] ?? '',
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => d[r - 1 + i]?.[c - 1 + j] ?? '')),
        setValues: (v: unknown[][]) => { v.forEach((row, i) => { d[r - 1 + i] = [...(d[r - 1 + i] ?? [])]; row.forEach((x, j) => { d[r - 1 + i]![c - 1 + j] = x }) }); return api },
        setNumberFormat: () => api, setFontWeight: () => api,
      }
      return api
    }
    return { getRange: range, getLastRow: () => d.length, getMaxRows: () => 1000, setFrozenRows: () => {}, appendRow: (v: unknown[]) => { d.push(v) }, getDataRange: () => ({ getValues: () => d }) }
  }
  const book = { getSheetByName: (n: string) => (sheets.has(n) ? wrap(n) : null), insertSheet: (n: string) => { sheets.set(n, []); return wrap(n) }, getNumSheets: () => sheets.size }
  const props = new Map([['AVAIN', 'k']])
  const code = readFileSync('apps-script/Koodi.gs', 'utf8')
  const doPost = new Function('SpreadsheetApp', 'PropertiesService', 'LockService', 'ContentService', 'Utilities', `${code};return doPost`)(
    { getActiveSpreadsheet: () => book, flush: () => {} },
    { getScriptProperties: () => ({ getProperty: (k: string) => props.get(k) ?? null, setProperty: (k: string, v: string) => props.set(k, v) }) },
    { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    { createTextOutput: (t: string) => ({ setMimeType: () => t }), MimeType: {} }, {},
  ) as (e: unknown) => string
  return { sheets, post: (o: unknown) => JSON.parse(doPost({ postData: { contents: JSON.stringify(o) } })) }
}

describe('Sheets-arkisto', () => {
  it('tallentaa kerran, palauttaa saman ja vaatii avaimen', () => {
    const { sheets, post } = fakeSheets()
    const e = entry(1, '2', reps(8, 7, 6))
    const msg = { avain: 'k', toiminto: 'tallenna', rivit: toRows(e), ohjelma: TEMPLATE }
    expect(post({ ...msg, avain: 'x' }).ok).toBe(false)
    expect(post(msg)).toEqual({ ok: true, tallessa: [e.id] })
    expect(post(msg).tallessa).toEqual([e.id])
    expect(sheets.get('Treeniloki')).toHaveLength(4)
    expect(sheets.get('Ohjelma-arkisto')).toHaveLength(2)
    const back = post({ avain: 'k', toiminto: 'lue' })
    expect(fromRows(back.rivit)).toEqual([{ ...e, synced: true }])
    expect(back.ohjelma.meso).toBe('Meso 4/26')
    expect(lastSets(fromRows(back.rivit), 'penkki')).toHaveLength(3)
  })
})
