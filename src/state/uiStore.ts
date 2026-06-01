import { create } from 'zustand'

export type Tab = 'treeni' | 'yhteenveto' | 'kehitys' | 'asetukset'

interface UiState {
  tab: Tab
  /** Yhteenveto-näkymän esivalittu historia (Katso tulokset -napista). */
  summarySeed: { week: number; day: number } | null
  setTab: (tab: Tab) => void
  openSummary: (seed?: { week: number; day: number }) => void
}

export const useUiStore = create<UiState>(set => ({
  tab: 'treeni',
  summarySeed: null,
  setTab: tab => set({ tab }),
  openSummary: seed => set({ tab: 'yhteenveto', summarySeed: seed ?? null }),
}))
