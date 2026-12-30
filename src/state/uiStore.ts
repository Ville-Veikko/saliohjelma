import { create } from 'zustand'

export type Tab = 'treeni' | 'yhteenveto' | 'kehitys' | 'asetukset'

export const useUiStore = create<{ tab: Tab; setTab: (tab: Tab) => void }>(set => ({
  tab: 'treeni',
  setTab: tab => set({ tab }),
}))
