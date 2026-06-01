import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const TIMER_DEFAULT = 120

/** Kertamigraatio vanhasta storage.js-avaimesta ettei kehonpaino katoa. */
function legacyBodyweight(): number | null {
  try {
    const raw = localStorage.getItem('saliohjelma_kehonpaino')
    return raw ? parseFloat(raw) : null
  } catch {
    return null
  }
}
function legacyTimer(): number {
  try {
    const raw = localStorage.getItem('saliohjelma_timer_kesto')
    return raw ? parseInt(raw, 10) : TIMER_DEFAULT
  } catch {
    return TIMER_DEFAULT
  }
}

interface SettingsState {
  bodyweight: number | null
  timerDuration: number
  setBodyweight: (kg: number) => void
  setTimerDuration: (s: number) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    set => ({
      bodyweight: legacyBodyweight(),
      timerDuration: legacyTimer(),
      setBodyweight: kg => set({ bodyweight: kg }),
      setTimerDuration: s => set({ timerDuration: s }),
    }),
    { name: 'saliohjelma:settings:v2' },
  ),
)
