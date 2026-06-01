/**
 * Raaka Sheets-historia → normalisoitu muoto + WorkoutHistory-portti.
 * Historia-avain "v{week}_Day{day}" parsitaan VAIN täällä (ennen toistui
 * neljässä tiedostossa). Tolerantti myös vanhalle "v{week}_{day}" -muodolle.
 */
import type { WorkoutHistory } from '../domain/types'
import type { HistoryResponseT, RawTulosT } from './sheetsContract'

export interface NormalizedTulos {
  liike: string
  raskasKg: number | null
  suunToistot: number | null
  sets: (number | null)[] // pituus 5
  setKgs: (number | null)[] // pituus 5
  bo: number | null
  boKg: number | null
  epleyMax: number | null
}

export interface WorkoutHistoryData extends WorkoutHistory {
  getDay(weekIndex: number, dayIndex: number): NormalizedTulos[]
  getTulos(weekIndex: number, dayIndex: number, exerciseName: string): NormalizedTulos | null
  hasDay(weekIndex: number, dayIndex: number): boolean
  /** Kaikki normalisoidut rivit (viikko/päivä tunnisteineen) — esim. liftHistorylle. */
  all(): { weekIndex: number; dayIndex: number; tulos: NormalizedTulos }[]
}

/** "v1_Day1" | "v1_1" → { weekIndex:0, dayIndex:0 }. null jos ei tunnisteta. */
export function parseHistoryKey(key: string): { weekIndex: number; dayIndex: number } | null {
  const m = /^v(\d+)_(?:Day)?(\d+)$/i.exec(key)
  if (!m) return null
  return { weekIndex: Number(m[1]) - 1, dayIndex: Number(m[2]) - 1 }
}

function numOr(v: number | null | undefined): number | null {
  return typeof v === 'number' ? v : null
}

function normalizeTulos(t: RawTulosT): NormalizedTulos {
  return {
    liike: t.liike,
    raskasKg: numOr(t.raskas_kg),
    suunToistot: numOr(t.suun_toistot),
    sets: [numOr(t.set1), numOr(t.set2), numOr(t.set3), numOr(t.set4), numOr(t.set5)],
    setKgs: [numOr(t.set1_kg), numOr(t.set2_kg), numOr(t.set3_kg), numOr(t.set4_kg), numOr(t.set5_kg)],
    bo: numOr(t.bo),
    boKg: numOr(t.bo_kg),
    epleyMax: numOr(t.epley_max),
  }
}

export function normalizeHistory(raw: HistoryResponseT): WorkoutHistoryData {
  // key `${weekIndex}_${dayIndex}` → rivit
  const byDay = new Map<string, NormalizedTulos[]>()

  for (const [key, value] of Object.entries(raw.historia)) {
    const parsed = parseHistoryKey(key)
    if (!parsed) continue
    const dayKey = `${parsed.weekIndex}_${parsed.dayIndex}`
    byDay.set(dayKey, value.tulokset.map(normalizeTulos))
  }

  const getDay = (w: number, d: number): NormalizedTulos[] => byDay.get(`${w}_${d}`) ?? []
  const getTulos = (w: number, d: number, name: string): NormalizedTulos | null =>
    getDay(w, d).find(t => t.liike === name) ?? null

  return {
    getDay,
    getTulos,
    hasDay: (w, d) => {
      const rows = byDay.get(`${w}_${d}`)
      return !!rows && rows.some(t => t.sets.some(s => s != null))
    },
    getSetReps: (w, d, name, setIndex) => getTulos(w, d, name)?.sets[setIndex] ?? null,
    getBoReps: (w, d, name) => getTulos(w, d, name)?.bo ?? null,
    all: () => {
      const out: { weekIndex: number; dayIndex: number; tulos: NormalizedTulos }[] = []
      for (const [dayKey, rows] of byDay) {
        const [w, d] = dayKey.split('_').map(Number) as [number, number]
        for (const tulos of rows) out.push({ weekIndex: w, dayIndex: d, tulos })
      }
      return out
    },
  }
}

/** Tyhjä historia (offline / ei dataa) — komponentit eivät kaadu. */
export function emptyHistory(): WorkoutHistoryData {
  return normalizeHistory({ ok: true, historia: {} })
}
