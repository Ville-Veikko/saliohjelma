/**
 * Yhdistää historialähteet per-liike-aikasarjaksi. Avain = liikkeen NIMI
 * (pienaakkosin), koska eri mesoissa id vaihtuu mutta nimi on pysyvä ja
 * kaikki lähteet ovat nimipohjaisia.
 *
 * Lähteet:
 *   1. workout-history.json — vanhat mesot, paras epley/viikko lasketaan
 *   2. history.json        — vanhat PR-rivit (epley valmiina)
 *   3. Sheets-epley        — AS:n laskema epley_max (KORJAA bugin: luettiin
 *                            ennen olematonta .epley-polkua)
 */
import { epley } from '../domain/epley'
import type { Program } from '../domain/types'
import type { EpleyResponseT } from './sheetsContract'

export interface LiftPoint {
  meso: string
  weekLabel: string
  epley1rm: number
  detail: string
}
export interface LiftSeries {
  name: string // display-nimi
  points: LiftPoint[]
}

// ── Lähteiden raakatyypit (public/-tiedostot) ─────────────────────────────

export interface WorkoutHistoryJson {
  [meso: string]: {
    viikot?: number
    [liftLower: string]:
      | number
      | undefined
      | {
          [weekLabel: string]: {
            raskas_kg?: number | null
            paivat?: { [day: string]: { raskas?: (number | null)[] } }
          }
        }
  }
}

export interface HistoryJson {
  [meso: string]: {
    [liftLower: string]: { viikko: string; kg: number | null; reps: number | null; epley: number | null }[]
  }
}

export interface LiftHistorySources {
  workoutHistory?: WorkoutHistoryJson | null
  historyJson?: HistoryJson | null
  sheetsEpley?: EpleyResponseT | null
}

/** Liikkeet joille epley lasketaan kehonpaino mukaan (bodyweight / +lisäpaino). */
function bodyweightLiftNames(program: Program): Set<string> {
  const set = new Set<string>()
  for (const day of program.days) {
    for (const ex of day.exercises) {
      if (ex.load.kind !== 'external') set.add(ex.name.toLowerCase())
    }
  }
  return set
}

export function buildLiftHistory(
  program: Program,
  bodyweight: number | null,
  sources: LiftHistorySources,
): Map<string, LiftSeries> {
  const bwLifts = bodyweightLiftNames(program)
  const bw = bodyweight ?? 0
  // lowerName → (meso → (weekLabel → LiftPoint)) säilyttäen lisäysjärjestys
  const series = new Map<string, { name: string; mesos: Map<string, Map<string, LiftPoint>> }>()

  const ensure = (lower: string, display: string) => {
    let s = series.get(lower)
    if (!s) {
      s = { name: display, mesos: new Map() }
      series.set(lower, s)
    }
    return s
  }
  const put = (lower: string, display: string, meso: string, week: string, e: number, detail: string) => {
    const s = ensure(lower, display)
    let wk = s.mesos.get(meso)
    if (!wk) {
      wk = new Map()
      s.mesos.set(meso, wk)
    }
    const prev = wk.get(week)
    if (!prev || e > prev.epley1rm) wk.set(week, { meso, weekLabel: week, epley1rm: e, detail })
  }

  // 1. workout-history.json
  if (sources.workoutHistory) {
    for (const [meso, mesoData] of Object.entries(sources.workoutHistory)) {
      for (const [liftLower, liftVal] of Object.entries(mesoData)) {
        if (liftLower === 'viikot' || typeof liftVal !== 'object' || liftVal == null) continue
        const addBw = bwLifts.has(liftLower) ? bw : 0
        for (const [weekLabel, weekData] of Object.entries(liftVal)) {
          const kg = weekData.raskas_kg
          if (kg == null) continue
          const kgEff = kg + addBw
          let best = 0
          let bestReps = 0
          for (const dayData of Object.values(weekData.paivat ?? {})) {
            for (const reps of dayData.raskas ?? []) {
              if (typeof reps !== 'number') continue
              const e = epley(kgEff, reps)
              if (e && e > best) {
                best = e
                bestReps = reps
              }
            }
          }
          if (best > 0) put(liftLower, liftLower, meso, weekLabel, best, `${kg} kg × ${bestReps}`)
        }
      }
    }
  }

  // 2. history.json (epley valmiina)
  if (sources.historyJson) {
    for (const [meso, mesoData] of Object.entries(sources.historyJson)) {
      for (const [liftLower, rows] of Object.entries(mesoData)) {
        for (const r of rows) {
          if (r.epley == null) continue
          put(liftLower, liftLower, meso, r.viikko, r.epley, `${r.kg ?? '?'} kg × ${r.reps ?? '?'}`)
        }
      }
    }
  }

  // 3. Sheets-epley (KORJAUS: liikkeet[] → Map, ei .epley-polkua)
  if (sources.sheetsEpley) {
    for (const lift of sources.sheetsEpley.liikkeet) {
      const lower = lift.nimi.toLowerCase()
      for (const p of lift.data) {
        if (p.epley_max == null) continue
        const week = typeof p.viikko === 'number' ? `V${p.viikko}` : String(p.viikko || '')
        put(lower, lift.nimi, p.meso, week, p.epley_max, `${p.kg ?? '?'} kg`)
      }
    }
  }

  // Litistä järjestyksessä
  const out = new Map<string, LiftSeries>()
  for (const [lower, s] of series) {
    const points: LiftPoint[] = []
    for (const wk of s.mesos.values()) for (const pt of wk.values()) points.push(pt)
    out.set(lower, { name: s.name, points })
  }
  return out
}
