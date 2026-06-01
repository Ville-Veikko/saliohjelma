import { create } from 'zustand'
import type { Program } from '../domain/types'
import { loadProgram } from '../domain/normalizeProgram'

interface ProgramState {
  status: 'loading' | 'ready' | 'invalid'
  program: Program | null
  errors: string[]
  load: () => Promise<void>
}

export const useProgramStore = create<ProgramState>(set => ({
  status: 'loading',
  program: null,
  errors: [],
  load: async () => {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}program.json`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: unknown = await res.json()
      const parsed = loadProgram(data)
      if (parsed.ok) {
        set({ status: 'ready', program: parsed.program, errors: [] })
      } else {
        set({ status: 'invalid', program: null, errors: parsed.errors })
      }
    } catch (err) {
      set({ status: 'invalid', program: null, errors: [(err as Error).message] })
    }
  },
}))
