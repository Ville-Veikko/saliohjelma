/**
 * Kesken oleva treeni. Persistoidaan localStorageen (korvaa storage.js).
 * Avain (meso,week,day) → sessio, jotta useampi keskeneräinen päivä säilyy
 * kuten ennen. Navigaatio EI riipu Sheets-datasta — sessio on totuuden lähde.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Program, SetEntry, WorkoutSession } from '../domain/types'
import { emptyResult } from '../domain/results'
import { setsForWeek } from '../domain/selectors'

function keyOf(meso: string, weekIndex: number, dayIndex: number): string {
  return `${meso}__${weekIndex}__${dayIndex}`
}

interface SessionState {
  sessions: Record<string, WorkoutSession>
  activeKey: string | null

  /** Aloita tai jatka. Säilyttää tallennetun jos rakenne täsmää. */
  start: (program: Program, weekIndex: number, dayIndex: number) => void
  startFresh: (program: Program, weekIndex: number, dayIndex: number) => void
  active: () => WorkoutSession | null
  recordSet: (exerciseId: string, setIndex: number, entry: SetEntry) => void
  recordBackoff: (exerciseId: string, entry: SetEntry) => void
  setActiveExercise: (exerciseId: string) => void
  exit: () => void
  clear: (meso: string, weekIndex: number, dayIndex: number) => void
  /** Onko keskeneräinen treeni jollekin tämän ohjelman päivälle. */
  findResumable: (program: Program) => { weekIndex: number; dayIndex: number } | null
}

/**
 * Puhdas haku — EI saa kutsua Zustand-selektorin sisällä (palauttaa uuden
 * objektin → ääretön render-silmukka). Käytä komponentissa useMemolla.
 */
export function findResumableSession(
  sessions: Record<string, WorkoutSession>,
  program: Program,
): { weekIndex: number; dayIndex: number } | null {
  for (const session of Object.values(sessions)) {
    if (session.meso !== program.meso) continue
    const day = program.days[session.dayIndex]
    if (!day || day.exercises.length !== session.results.length) continue
    const touched = session.results.some(r => r.sets.some(s => s.status !== 'pending'))
    if (touched) return { weekIndex: session.weekIndex, dayIndex: session.dayIndex }
  }
  return null
}

function freshSession(program: Program, weekIndex: number, dayIndex: number): WorkoutSession {
  const day = program.days[dayIndex]!
  return {
    meso: program.meso,
    weekIndex,
    dayIndex,
    activeExerciseId: day.exercises[0]!.id,
    startedAt: new Date().toISOString(),
    results: day.exercises.map(ex => emptyResult(ex.id, setsForWeek(program, weekIndex, ex), false)),
  }
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      sessions: {},
      activeKey: null,

      start: (program, weekIndex, dayIndex) => {
        const key = keyOf(program.meso, weekIndex, dayIndex)
        const existing = get().sessions[key]
        const expectedLen = program.days[dayIndex]!.exercises.length
        if (existing && existing.results.length === expectedLen) {
          set({ activeKey: key })
          return
        }
        set(s => ({
          sessions: { ...s.sessions, [key]: freshSession(program, weekIndex, dayIndex) },
          activeKey: key,
        }))
      },

      startFresh: (program, weekIndex, dayIndex) => {
        const key = keyOf(program.meso, weekIndex, dayIndex)
        set(s => ({
          sessions: { ...s.sessions, [key]: freshSession(program, weekIndex, dayIndex) },
          activeKey: key,
        }))
      },

      active: () => {
        const { activeKey, sessions } = get()
        return activeKey ? sessions[activeKey] ?? null : null
      },

      recordSet: (exerciseId, setIndex, entry) => {
        const { activeKey, sessions } = get()
        if (!activeKey) return
        const session = sessions[activeKey]
        if (!session) return
        const results = session.results.map(r => {
          if (r.exerciseId !== exerciseId) return r
          const sets = r.sets.slice()
          sets[setIndex] = entry
          return { ...r, sets }
        })
        set({ sessions: { ...sessions, [activeKey]: { ...session, results } } })
      },

      recordBackoff: (exerciseId, entry) => {
        const { activeKey, sessions } = get()
        if (!activeKey) return
        const session = sessions[activeKey]
        if (!session) return
        const results = session.results.map(r =>
          r.exerciseId === exerciseId ? { ...r, backoff: entry } : r,
        )
        set({ sessions: { ...sessions, [activeKey]: { ...session, results } } })
      },

      setActiveExercise: exerciseId => {
        const { activeKey, sessions } = get()
        if (!activeKey) return
        const session = sessions[activeKey]
        if (!session) return
        set({ sessions: { ...sessions, [activeKey]: { ...session, activeExerciseId: exerciseId } } })
      },

      exit: () => set({ activeKey: null }),

      clear: (meso, weekIndex, dayIndex) => {
        const key = keyOf(meso, weekIndex, dayIndex)
        set(s => {
          const sessions = { ...s.sessions }
          delete sessions[key]
          return { sessions, activeKey: s.activeKey === key ? null : s.activeKey }
        })
      },

      findResumable: program => findResumableSession(get().sessions, program),
    }),
    {
      name: 'saliohjelma:session:v2',
      partialize: s => ({ sessions: s.sessions, activeKey: s.activeKey }),
    },
  ),
)
