/**
 * AINOA paikka joka tietää Sheets-polut, URL-parametrit ja avainmuodot.
 * Validoi jokaisen vastauksen Zodilla ja palauttaa domain-tyyppejä — komponentit
 * eivät koskaan näe raakaa Apps Script -JSONia.
 */
import { z } from 'zod'
import type { Program, WorkoutSession } from '../domain/types'
import { EpleyResponse, HistoryResponse, KehoResponse } from './sheetsContract'
import type { EpleyResponseT } from './sheetsContract'
import { normalizeHistory, type WorkoutHistoryData } from './normalizeHistory'
import { buildSavePayload } from './buildSavePayload'

const DEFAULT_URL =
  'https://script.google.com/macros/s/AKfycbxZG_4VmrwoJkSc4L3zk-rgF5oBlEG_5FSoWGw0BOgUF5oPg9E0FabysRprXovcFeA/exec'

export const SHEETS_URL: string =
  (import.meta.env.VITE_SHEETS_URL as string | undefined) ?? DEFAULT_URL

export class SheetsError extends Error {}

export interface BodyPoint {
  pvm: string
  paino: number | null
  rasva: number | null
  lihas: number | null
}

async function getJson<T>(schema: z.ZodType<T>, params: string): Promise<T> {
  const res = await fetch(`${SHEETS_URL}${params}`)
  if (!res.ok) throw new SheetsError(`HTTP ${res.status}`)
  const json: unknown = await res.json()
  if (json && typeof json === 'object' && (json as { ok?: unknown }).ok === false) {
    throw new SheetsError(String((json as { error?: unknown }).error ?? 'Sheets-virhe'))
  }
  const parsed = schema.safeParse(json)
  if (!parsed.success) throw new SheetsError('Sheets-vastaus ei vastaa skeemaa')
  return parsed.data
}

export async function fetchHistory(meso: string): Promise<WorkoutHistoryData> {
  const raw = await getJson(HistoryResponse, '?meso=' + encodeURIComponent(meso))
  return normalizeHistory(raw)
}

/** Epley-data nimellä avaimitettuna (KORJAUS: ennen luettiin olematonta .epley-polkua). */
export async function fetchEpley(): Promise<EpleyResponseT> {
  return getJson(EpleyResponse, '?action=epley')
}

function num(v: unknown): number | null {
  if (typeof v === 'number') return v
  if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v)
  return null
}

export async function fetchBodyComposition(): Promise<BodyPoint[]> {
  const raw = await getJson(KehoResponse, '?action=kehonkoostumus')
  return raw.rows.map(r => ({
    pvm: String(r.pvm ?? r.Pvm ?? r['Päivä'] ?? ''),
    paino: num(r.paino ?? r.Paino),
    rasva: num(r.rasva ?? r.Rasva ?? r['rasva%'] ?? r['Rasva%']),
    lihas: num(r.lihas ?? r.Lihas ?? r.lihasmassa),
  }))
}

/** Tallennus: window.open(?data=...) koska Apps Script ei salli POST/CORS. */
export function saveSession(program: Program, session: WorkoutSession): void {
  const payload = buildSavePayload(program, session)
  const encoded = encodeURIComponent(JSON.stringify(payload))
  window.open(`${SHEETS_URL}?data=${encoded}`, '_blank')
}
