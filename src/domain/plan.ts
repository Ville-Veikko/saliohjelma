/** Meso-ohjelma: se mitä suunnittelunäkymä muokkaa. Treeninäkymä lukee tästä johdetun Programin. */
import { z } from 'zod'
import { lookup, customExercise, GROUPS, type CatalogExercise } from './catalog'
import { lastSets, mesoKey, type LogEntry, type LogSet } from './log'
import type { Exercise, LoadKind, Program } from './types'

export interface PlanExercise {
  uid: string
  ex: string
  kg: number
  sets: number
  lo: number
  hi: number
  /** Suunnittelussa nostettu paino (vain näyttöä varten) */
  up?: boolean
}
export interface PlanDay { id: string; blocks: PlanExercise[][] }
export interface Plan { meso: string; weeks: number; days: PlanDay[] }

let counter = 0
export const uid = () => `${Date.now().toString(36)}${(counter++).toString(36)}`

export const rirFor = (weeks: number, w: number) => Math.max(0, Math.min(3, weeks - 1 - w))
/** Pääliikkeet saavat yhden lisäsetin meson jälkipuoliskolla. */
export const extraSet = (main: boolean, weeks: number, w: number) => (main && w >= Math.ceil(weeks / 2) ? 1 : 0)

/** Nosta painoa, kun ensimmäinen setti ylsi ylärajaan eikä yksikään jäänyt alarajan alle. */
export function shouldRaise(sets: LogSet[], lo: number, hi: number): boolean {
  return sets.length > 0 && sets[0]!.reps >= hi && sets.every(s => s.reps >= lo)
}

export function makeExercise(ex: string, log: LogEntry[], custom: CatalogExercise[], from?: { meso: string; dayId: string; base?: PlanExercise }): PlanExercise {
  const c = lookup(ex, custom)
  const lo = from?.base?.lo ?? (c.main ? 6 : 10)
  const hi = from?.base?.hi ?? (c.main ? 8 : 15)
  const last = lastSets(log, ex, from?.meso, from?.dayId)
  const lastKg = last ? Math.max(...last.map(s => s.kg)) : null
  const up = c.load !== 'body' && last != null && shouldRaise(last, lo, hi)
  const kg = c.load === 'body' ? 0 : lastKg != null ? lastKg + (up ? c.step : 0) : from?.base?.kg ?? (c.load === 'plus' ? 0 : c.step * 4)
  return { uid: uid(), ex, kg, sets: from?.base?.sets ?? 3, lo, hi, up }
}

/** Seuraavan meson nimi: juokseva numero vuoden sisällä. */
export function nextMeso(names: string[], now = new Date()): string {
  const yy = now.getFullYear() % 100
  const nums = names.map(mesoKey).filter(k => Math.floor(k / 100) === yy).map(k => k % 100)
  // Vuoden viimeisinä päivinä suunniteltu meso tehdään jo ensi vuonna
  if (now.getMonth() === 11 && now.getDate() >= 15) {
    const next = names.map(mesoKey).filter(k => Math.floor(k / 100) === yy + 1).map(k => k % 100)
    return `Meso ${Math.max(0, ...next) + 1}/${yy + 1}`
  }
  return `Meso ${Math.max(0, ...nums) + 1}/${yy}`
}

/** Uusi meso edellisen pohjalta viimeisillä painoilla. */
export function draftFrom(prev: Plan, log: LogEntry[], custom: CatalogExercise[]): Plan {
  return {
    meso: nextMeso([prev.meso, ...log.map(e => e.meso)]),
    weeks: prev.weeks,
    days: prev.days.map(d => ({
      id: d.id,
      blocks: d.blocks.map(b => b.map(p => makeExercise(p.ex, log, custom, { meso: prev.meso, dayId: d.id, base: p }))),
    })),
  }
}

const p = (ex: string, kg: number, lo = 10, hi = 15): PlanExercise => ({ uid: uid(), ex, kg, sets: 3, lo, hi })
const m = (ex: string, kg: number) => p(ex, kg, 6, 8)
/** Lähtöpohja ensimmäiselle käynnistykselle. */
export const TEMPLATE: Plan = {
  meso: 'Meso 4/26',
  weeks: 4,
  days: [
    { id: '1', blocks: [[m('penkki', 80), p('jalannosto', 0)], [m('leuat', 7.5), p('selkapenkki', 0)], [m('kyykky', 82.5), p('sivunosto', 12)], [p('ojentajat', 22.5), p('hauis_kp', 14)], [p('olka_kaapeli', 7.5)]] },
    { id: '2', blocks: [[m('incline', 70), p('takaolka', 8)], [m('kaapelisoutu', 67.5), p('sivunosto', 10)], [m('maastaveto', 100)], [p('olkapaaprassi', 18), p('hauis_kp', 14)], [p('pohkeet', 18)]] },
    { id: '3', blocks: [[m('kyykky', 82.5), p('sivunosto', 12)], [m('kp_penkki', 32), p('kp_soutu', 32)], [m('leuat', 0), p('cable_fly', 20)], [p('olka_kaapeli', 7.5), p('ojentajat', 22.5)]] },
  ],
}

function toLoad(c: CatalogExercise, kg: number): LoadKind {
  if (c.load === 'body') return { kind: 'bodyweight' }
  if (c.load === 'plus') return { kind: 'bodyweight_plus', addKg: kg }
  return { kind: 'external', kg }
}

export function toProgram(plan: Plan, custom: CatalogExercise[]): Program {
  return {
    meso: plan.meso,
    weekCount: plan.weeks,
    weeks: Array.from({ length: plan.weeks }, (_, index) => ({ index, rir: rirFor(plan.weeks, index) })),
    days: plan.days.map((d, index) => {
      const conv = (e: PlanExercise): Exercise => {
        const c = lookup(e.ex, custom)
        return { id: e.uid, ex: e.ex, name: c.name, role: c.main ? 'paalliike' : 'lisaliike', load: toLoad(c, e.kg), step: c.step, repsMin: e.lo, repsMax: e.hi, baseSets: e.sets }
      }
      return { id: d.id, index, exercises: d.blocks.flat().map(conv), groups: d.blocks.map(b => ({ exerciseIds: b.map(e => e.uid) })) }
    }),
  }
}

export function planProblem(plan: Plan): string | null {
  if (!plan.meso.trim()) return 'Anna mesolle nimi'
  const i = plan.days.findIndex(d => !d.blocks.length)
  return i >= 0 ? `Päivä ${i + 1} on tyhjä. Lisää liikkeitä tai poista päivä` : null
}

// ── Ohjelman jakaminen linkkinä: #ohjelma=<base64url> ──
const LinkExercise = z.object({
  ex: z.string().min(1).max(80),
  kg: z.number().min(0).max(500),
  sets: z.number().int().min(1).max(8),
  lo: z.number().int().min(1).max(100),
  hi: z.number().int().min(1).max(100),
  group: z.enum(GROUPS).optional(),
})
const LinkPlan = z.object({
  meso: z.string().min(1).max(40),
  weeks: z.number().int().min(2).max(8),
  days: z.array(z.array(z.array(LinkExercise).min(1).max(2)).min(1).max(15)).min(1).max(7),
})

export function b64encode(text: string): string {
  let s = ''
  new TextEncoder().encode(text).forEach(b => { s += String.fromCharCode(b) })
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function b64decode(text: string): string {
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))
}

export function planFromLink(code: string): { plan: Plan; custom: CatalogExercise[] } | null {
  try {
    const raw = LinkPlan.parse(JSON.parse(b64decode(code)))
    const custom: CatalogExercise[] = []
    const days = raw.days.map((blocks, i) => ({
      id: String(i + 1),
      blocks: blocks.map(b => b.map(({ group, ...e }) => {
        if (e.ex.startsWith('oma:') && !custom.some(c => c.id === e.ex)) custom.push(customExercise(e.ex.slice(4), group ?? 'Keskivartalo'))
        return { ...e, uid: uid(), hi: Math.max(e.lo, e.hi) }
      })),
    }))
    return { plan: { meso: raw.meso, weeks: raw.weeks, days }, custom }
  } catch {
    return null
  }
}
