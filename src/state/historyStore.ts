/**
 * Sheets-datan cache. EI vaikuta navigaatioon (poistaa näkymähypyt).
 * Komponentit lukevat AsyncData-tilan ja renderöivät loading/error/data paikallaan.
 */
import { create } from 'zustand'
import { type AsyncData, idle, loading, success, failure } from '../lib/async'
import { fetchHistory, fetchEpley, fetchBodyComposition, type BodyPoint } from '../api/sheets'
import type { WorkoutHistoryData } from '../api/normalizeHistory'
import type { EpleyResponseT } from '../api/sheetsContract'

interface HistoryState {
  history: AsyncData<WorkoutHistoryData>
  epley: AsyncData<EpleyResponseT>
  body: AsyncData<BodyPoint[]>
  fetchAll: (meso: string) => void
  refetchHistory: (meso: string) => void
}

export const useHistoryStore = create<HistoryState>((set) => {
  const runHistory = (meso: string) => {
    set({ history: loading() })
    fetchHistory(meso)
      .then(data => set({ history: success(data) }))
      .catch((e: Error) => set({ history: failure(e.message) }))
  }
  return {
    history: idle(),
    epley: idle(),
    body: idle(),
    fetchAll: meso => {
      runHistory(meso)
      set({ epley: loading() })
      fetchEpley()
        .then(data => set({ epley: success(data) }))
        .catch((e: Error) => set({ epley: failure(e.message) }))
      set({ body: loading() })
      fetchBodyComposition()
        .then(data => set({ body: success(data) }))
        .catch((e: Error) => set({ body: failure(e.message) }))
    },
    refetchHistory: runHistory,
  }
})
