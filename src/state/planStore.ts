import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Plan } from '../domain/plan'
import type { CatalogExercise } from '../domain/catalog'

interface PlanState {
  plan: Plan | null
  custom: CatalogExercise[]
  /** Kesken oleva suunnittelu säilyy, vaikka sovellus suljetaan. */
  draft: { mode: 'new' | 'edit'; plan: Plan } | null
  setPlan: (p: Plan) => void
  setDraft: (d: PlanState['draft']) => void
  addCustom: (c: CatalogExercise[]) => void
  /** Arkistosta palautettu ohjelma otetaan käyttöön vain, jos puhelimessa ei ole omaa. */
  restore: (raw: unknown) => void
}

export const usePlanStore = create<PlanState>()(
  persist(
    (set, get) => ({
      plan: null,
      custom: [],
      draft: null,
      setPlan: plan => set({ plan, draft: null }),
      setDraft: draft => set({ draft }),
      addCustom: c => set(s => ({ custom: [...s.custom, ...c.filter(n => !s.custom.some(o => o.id === n.id))] })),
      restore: raw => {
        const p = raw as Plan | null
        if (!get().plan && p && typeof p.meso === 'string' && Array.isArray(p.days)) set({ plan: p })
      },
    }),
    { name: 'saliohjelma:ohjelma:v3' },
  ),
)
