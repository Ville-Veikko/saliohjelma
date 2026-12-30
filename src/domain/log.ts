/** Treeniloki: puhelimessa oleva totuuslähde, josta historia ja tavoitteet lasketaan. */
import type { WorkoutHistory } from './types'

export interface LogSet {
  ex: string // liikepankin id
  name: string
  n: number // setin järjestysnumero 1..
  kg: number // lisäpaino/ulkoinen kuorma, oma paino = 0
  reps: number
}
export interface LogEntry {
  id: string // "<aikaleima>-<dayId>"
  meso: string
  week: number // 1..
  dayId: string
  day: number // näkyvä päivänumero 1..
  date: string // "2026-12-30", tuoduilla vanhoilla ""
  sets: LogSet[]
  synced: boolean
}

export function mesoKey(meso: string): number {
  const m = /(\d+)\s*\/\s*(\d+)/.exec(meso)
  return m ? (Number(m[2]) % 100) * 100 + Number(m[1]) : 0
}

/** Vanhin ensin. */
export function sortLog(entries: LogEntry[]): LogEntry[] {
  return [...entries].sort((a, b) =>
    mesoKey(a.meso) - mesoKey(b.meso) || a.week - b.week || a.date.localeCompare(b.date) || a.day - b.day || a.id.localeCompare(b.id))
}

/** Uusin kirjaus tietylle meson viikolle ja päivälle. */
export function findEntry(entries: LogEntry[], meso: string, week: number, dayId: string): LogEntry | null {
  let hit: LogEntry | null = null
  for (const e of entries) {
    if (e.meso === meso && e.week === week && e.dayId === dayId && (!hit || e.id > hit.id)) hit = e
  }
  return hit
}

/** Liikkeen viimeisimmät setit; ensisijaisesti sama meso ja päivä, muuten viimeisin mistä tahansa. */
export function lastSets(entries: LogEntry[], ex: string, meso?: string, dayId?: string): LogSet[] | null {
  const sorted = sortLog(entries).reverse()
  const pick = (list: LogEntry[]) => {
    for (const e of list) {
      const s = e.sets.filter(t => t.ex === ex)
      if (s.length) return s
    }
    return null
  }
  return pick(sorted.filter(e => e.meso === meso && e.dayId === dayId)) ?? pick(sorted)
}

export function historyFor(entries: LogEntry[], meso: string): WorkoutHistory {
  const sets = (w: number, dayId: string, ex: string) =>
    findEntry(entries, meso, w + 1, dayId)?.sets.filter(s => s.ex === ex) ?? []
  return {
    getSetReps: (w, dayId, ex, i) => sets(w, dayId, ex).find(s => s.n === i + 1)?.reps ?? null,
    getKg: (w, dayId, ex) => sets(w, dayId, ex).at(-1)?.kg ?? null,
    hasDay: (w, dayId) => findEntry(entries, meso, w + 1, dayId) != null,
  }
}
