/** Sheets-arkisto. Puhelin on totuuslähde, arkisto on varmuuskopio. */
import { z } from 'zod'
import type { LogEntry, LogSet } from '../domain/log'
import { idForOldName, lookup } from '../domain/catalog'
import type { Plan } from '../domain/plan'

export interface Connection { url: string; key: string }

const num = z.number().nullable()
export const BodyPoint = z.object({ pvm: z.string(), paino: num, rasva: num, lihas: num })
export type BodyPointT = z.infer<typeof BodyPoint>

const Row = z.object({
  id: z.string(), pvm: z.string(), meso: z.string(), viikko: z.number(), paiva: z.number(),
  liike: z.string(), liikeId: z.string(), setti: z.number(), kg: z.number(), toistot: z.number(),
})
export type RowT = z.infer<typeof Row>

export function toRows(e: LogEntry): RowT[] {
  return e.sets.map(s => ({ id: e.id, pvm: e.date, meso: e.meso, viikko: e.week, paiva: e.day, liike: s.name, liikeId: s.ex, setti: s.n, kg: s.kg, toistot: s.reps }))
}

export function fromRows(rows: RowT[]): LogEntry[] {
  const map = new Map<string, LogEntry>()
  for (const r of rows) {
    let e = map.get(r.id)
    if (!e) {
      e = { id: r.id, meso: r.meso, week: r.viikko, day: r.paiva, dayId: r.id.split('-')[1] ?? String(r.paiva), date: r.pvm, sets: [], synced: true }
      map.set(r.id, e)
    }
    e.sets.push({ ex: r.liikeId, name: r.liike, n: r.setti, kg: r.kg, reps: r.toistot })
  }
  return [...map.values()]
}

/** text/plain pitää pyynnön yksinkertaisena, jolloin Apps Script pystyy vastaamaan selaimelle. */
async function call<T>(c: Connection, schema: z.ZodType<T>, body: Record<string, unknown>): Promise<T> {
  if (!navigator.onLine) throw new Error('ei verkkoyhteyttä')
  const res = await fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ avain: c.key, ...body }) })
    .catch(() => { throw new Error('Sheetsiin ei saatu yhteyttä') })
  if (!res.ok) throw new Error(`Sheets vastasi virheellä ${res.status}`)
  const json = (await res.json()) as { ok?: boolean; virhe?: string }
  if (!json.ok) throw new Error(json.virhe ?? 'Sheets ei hyväksynyt pyyntöä')
  return schema.parse(json)
}

/** Palauttaa niiden treenien tunnisteet, jotka arkisto vahvisti tallennetuiksi. */
export async function sendEntries(c: Connection, entries: LogEntry[], plan: Plan | null): Promise<string[]> {
  const r = await call(c, z.object({ tallessa: z.array(z.string()) }), { toiminto: 'tallenna', rivit: entries.flatMap(toRows), ohjelma: plan })
  return r.tallessa
}

export async function readArchive(c: Connection): Promise<{ entries: LogEntry[]; plan: unknown }> {
  const r = await call(c, z.object({ rivit: z.array(Row), ohjelma: z.unknown() }), { toiminto: 'lue' })
  return { entries: fromRows(r.rivit), plan: r.ohjelma }
}

export async function readBody(c: Connection): Promise<BodyPointT[]> {
  return (await call(c, z.object({ mittaukset: z.array(BodyPoint) }), { toiminto: 'keho' })).mittaukset
}

// ── Kertatuonti vanhasta Sheets-rajapinnasta (Meso 3/26 ja 4/26) ──
const OLD_URL = 'https://script.google.com/macros/s/AKfycbxZG_4VmrwoJkSc4L3zk-rgF5oBlEG_5FSoWGw0BOgUF5oPg9E0FabysRprXovcFeA/exec'
export const OLD_MESOS = ['Meso 3/26', 'Meso 4/26']
const OldHistory = z.object({ historia: z.record(z.string(), z.object({ tulokset: z.array(z.record(z.string(), z.unknown())) })) })

export function parseOldHistory(meso: string, raw: unknown): LogEntry[] {
  const out: LogEntry[] = []
  for (const [key, { tulokset }] of Object.entries(OldHistory.parse(raw).historia)) {
    const m = /^v(\d+)_(?:Day)?(\d+)$/i.exec(key)
    if (!m) continue
    const sets: LogSet[] = []
    for (const t of tulokset) {
      const ex = idForOldName(String(t.liike))
      const val = (k: string) => (typeof t[k] === 'number' ? (t[k] as number) : null)
      for (let n = 1; n <= 5; n++) {
        const reps = val(`set${n}`)
        if (reps) sets.push({ ex, name: lookup(ex).name, n, kg: val(`set${n}_kg`) ?? val('raskas_kg') ?? 0, reps })
      }
    }
    // Pysyvä tunniste: sama tuonti kahdesti ei luo kaksoiskappaleita
    if (sets.length) out.push({ id: `0${meso.replace(/\D/g, '')}v${m[1]}-${m[2]}`, meso, week: Number(m[1]), day: Number(m[2]), dayId: m[2]!, date: '', sets, synced: false })
  }
  return out
}

export async function fetchOldEntries(): Promise<LogEntry[]> {
  const all = await Promise.all(OLD_MESOS.map(async meso => {
    const res = await fetch(`${OLD_URL}?meso=${encodeURIComponent(meso)}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return parseOldHistory(meso, await res.json())
  }))
  return all.flat()
}
