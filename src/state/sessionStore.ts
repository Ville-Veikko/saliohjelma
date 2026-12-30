/** Kesken olevat treenit. Avain (meso, viikko, päivän id) kestää ohjelman muokkaamisen. */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ExerciseResult, Program, SetEntry, WorkoutSession } from '../domain/types'
import { emptyResult, PENDING } from '../domain/results'
import { setsForWeek } from '../domain/selectors'

const keyOf = (meso: string, w: number, dayId: string) => `${meso}__${w}__${dayId}`

/** Sovittaa session nykyiseen ohjelmaan kirjattuja settejä hukkaamatta. null, jos päivää ei enää ole. */
export function reconcile(program: Program, s: WorkoutSession): WorkoutSession | null {
  const day = program.days.find(d => d.id === s.dayId)
  if (!day || !day.exercises.length || s.weekIndex >= program.weekCount) return null
  const results = day.exercises.map((ex): ExerciseResult => {
    const n = setsForWeek(program, s.weekIndex, ex)
    const old = s.results.find(r => r.exerciseId === ex.id)
    if (!old) return emptyResult(ex.id, n)
    const used = old.sets.findLastIndex(e => e.status !== 'pending') + 1
    const len = Math.max(n, used)
    return { ...old, sets: Array.from({ length: len }, (_, i) => old.sets[i] ?? PENDING) }
  })
  const active = day.exercises.some(e => e.id === s.activeExerciseId) ? s.activeExerciseId : day.exercises[0]!.id
  return { ...s, results, activeExerciseId: active }
}

export const touched = (s: WorkoutSession) => s.results.some(r => r.sets.some(e => e.status !== 'pending'))

interface SessionState {
  sessions: Record<string, WorkoutSession>
  activeKey: string | null
  start: (program: Program, weekIndex: number, dayIndex: number, fresh?: boolean) => void
  applyProgram: (program: Program) => void
  recordSet: (exerciseId: string, setIndex: number, entry: SetEntry) => void
  setKg: (exerciseId: string, kg: number) => void
  setActiveExercise: (exerciseId: string) => void
  exit: () => void
  clearActive: () => void
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => {
      const patch = (f: (s: WorkoutSession) => WorkoutSession) => {
        const { activeKey, sessions } = get()
        const cur = activeKey ? sessions[activeKey] : null
        if (activeKey && cur) set({ sessions: { ...sessions, [activeKey]: f(cur) } })
      }
      const patchResult = (id: string, f: (r: ExerciseResult) => ExerciseResult) =>
        patch(s => ({ ...s, results: s.results.map(r => (r.exerciseId === id ? f(r) : r)) }))
      return {
        sessions: {},
        activeKey: null,
        start: (program, weekIndex, dayIndex, fresh = false) => {
          const day = program.days[dayIndex]!
          const key = keyOf(program.meso, weekIndex, day.id)
          const old = get().sessions[key]
          const session = (!fresh && old && reconcile(program, old)) || {
            meso: program.meso, weekIndex, dayId: day.id, activeExerciseId: day.exercises[0]!.id, startedAt: new Date().toISOString(),
            results: day.exercises.map(ex => emptyResult(ex.id, setsForWeek(program, weekIndex, ex))),
          }
          set(s => ({ sessions: { ...s.sessions, [key]: session }, activeKey: key }))
        },
        applyProgram: program => set(s => {
          const sessions: Record<string, WorkoutSession> = {}
          for (const [k, v] of Object.entries(s.sessions)) {
            const r = v.meso === program.meso ? reconcile(program, v) : null
            if (r) sessions[k] = r
          }
          return { sessions, activeKey: s.activeKey && sessions[s.activeKey] ? s.activeKey : null }
        }),
        recordSet: (id, i, entry) => patchResult(id, r => ({ ...r, sets: r.sets.map((e, j) => (j === i ? entry : e)) })),
        setKg: (id, kg) => patchResult(id, r => ({ ...r, kg })),
        setActiveExercise: id => patch(s => ({ ...s, activeExerciseId: id })),
        exit: () => set({ activeKey: null }),
        clearActive: () => set(s => {
          const sessions = { ...s.sessions }
          if (s.activeKey) delete sessions[s.activeKey]
          return { sessions, activeKey: null }
        }),
      }
    },
    { name: 'saliohjelma:sessions:v3', partialize: s => ({ sessions: s.sessions, activeKey: s.activeKey }) },
  ),
)
