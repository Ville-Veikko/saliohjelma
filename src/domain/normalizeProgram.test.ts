import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadProgram } from './normalizeProgram'
import { parseProgram } from './programSchema'
import { setsForWeek, effectiveKg, loadLabel, mainLifts, findExercise } from './selectors'

const programPath = fileURLToPath(new URL('../../public/program.json', import.meta.url))
const realProgram = JSON.parse(readFileSync(programPath, 'utf8'))

describe('loadProgram (oikea public/program.json)', () => {
  const res = loadProgram(realProgram)
  if (!res.ok) throw new Error('program.json ei validoidu: ' + res.errors.join(', '))
  const program = res.program

  it('johtaa meso-nimet oikein', () => {
    expect(program.meso).toBe('Meso 4/26')
    expect(program.mesoCode).toBe('M4/26')
  })

  it('viikot ja per-viikko-setit', () => {
    expect(program.weekCount).toBe(4)
    expect(program.weeks.map(w => w.sets)).toEqual([3, 3, 4, 5])
    expect(program.weeks.map(w => w.rir)).toEqual([3, 2, 1, 0])
  })

  it('D1: 9 liikettä, 5 ryhmää (4 superset-paria + 1 yksin)', () => {
    const d1 = program.days[0]!
    expect(d1.exercises).toHaveLength(9)
    expect(d1.groups).toHaveLength(5)
    expect(d1.groups.filter(g => g.exerciseIds.length === 2)).toHaveLength(4)
    expect(d1.groups.filter(g => g.exerciseIds.length === 1)).toHaveLength(1)
    // Ensimmäinen pari Penkki + Leg raise
    expect(d1.groups[0]!.exerciseIds).toEqual(['penkki', 'leg_raise'])
  })

  it('LoadKind: Penkki external 80, Leuat +7.5, Leg raise bw', () => {
    const penkki = findExercise(program, 'penkki')!
    const leuat = findExercise(program, 'leuat')!
    const legRaise = findExercise(program, 'leg_raise')!
    expect(penkki.load).toEqual({ kind: 'external', kg: 80 })
    expect(leuat.load).toEqual({ kind: 'bodyweight_plus', addKg: 7.5 })
    expect(legRaise.load).toEqual({ kind: 'bodyweight' })
  })

  it('effectiveKg lisää kehonpainon vain bw-liikkeille', () => {
    const leuat = findExercise(program, 'leuat')!
    const penkki = findExercise(program, 'penkki')!
    const legRaise = findExercise(program, 'leg_raise')!
    expect(effectiveKg(leuat.load, 84)).toBe(91.5)   // 84 + 7.5
    expect(effectiveKg(penkki.load, 84)).toBe(80)    // external ei muutu
    expect(effectiveKg(legRaise.load, 84)).toBe(84)  // puhdas bw
    expect(effectiveKg(legRaise.load, null)).toBeNull()
  })

  it('loadLabel', () => {
    expect(loadLabel(findExercise(program, 'penkki')!.load)).toBe('80 kg')
    expect(loadLabel(findExercise(program, 'leuat')!.load)).toBe('+7.5 kg')
    expect(loadLabel(findExercise(program, 'leg_raise')!.load)).toBe('bw')
  })

  it('setsForWeek seuraa setteja_per_viikko, ei liikkeen baseSets', () => {
    const penkki = findExercise(program, 'penkki')!
    expect(setsForWeek(program, 0, penkki)).toBe(3)
    expect(setsForWeek(program, 2, penkki)).toBe(4)
    expect(setsForWeek(program, 3, penkki)).toBe(5)
  })

  it('mainLifts johtaa pääliikkeet datasta (ei kovakoodia)', () => {
    const lifts = mainLifts(program)
    expect(lifts).toContain('Penkki')
    expect(lifts).toContain('Kyykky')
    expect(lifts).toContain('Maastaveto')
    // Apuliike ei mukana
    expect(lifts).not.toContain('Leg raise')
    // Kyykky esiintyy D1 ja D3 mutta vain kerran listassa
    expect(lifts.filter(l => l === 'Kyykky')).toHaveLength(1)
  })
})

describe('validointi (superRefine)', () => {
  const base = () => JSON.parse(JSON.stringify(realProgram))

  it('hyväksyy ehjän ohjelman', () => {
    expect(parseProgram(base()).ok).toBe(true)
  })

  it('hylkää väärän setteja_per_viikko-pituuden', () => {
    const p = base()
    p.setteja_per_viikko = [3, 3, 4] // pitäisi olla 4
    const res = parseProgram(p)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.errors.some(e => e.includes('setteja_per_viikko'))).toBe(true)
  })

  it('hylkää yksipuolisen superset_pari -viittauksen', () => {
    const p = base()
    // riko Leg raisen takaisinviittaus
    const legRaise = p.paivat.D1.liikkeet.find((e: any) => e.id === 'leg_raise')
    legRaise.superset_pari = null
    const res = parseProgram(p)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.errors.some(e => e.includes('molemminpuolisuus'))).toBe(true)
  })

  it('hylkää duplikaatti-id:n', () => {
    const p = base()
    p.paivat.D1.liikkeet[0].id = 'kyykky' // törmää D1:n kyykkyyn
    const res = parseProgram(p)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.errors.some(e => e.includes('toistuu'))).toBe(true)
  })
})
