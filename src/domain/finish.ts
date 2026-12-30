import type { LogEntry, LogSet } from './log'
import type { Program, WorkoutHistory, WorkoutSession } from './types'

export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Kesken oleva treeni → lokimerkintä. null, jos yhtään settiä ei ole tehty. */
export function finishSession(program: Program, s: WorkoutSession, now = new Date()): LogEntry | null {
  const day = program.days.find(d => d.id === s.dayId)
  if (!day) return null
  const sets: LogSet[] = day.exercises.flatMap(ex =>
    (s.results.find(r => r.exerciseId === ex.id)?.sets ?? []).flatMap((e, i) =>
      e.status === 'done' ? [{ ex: ex.ex, name: ex.name, n: i + 1, kg: e.kg, reps: e.reps }] : []))
  if (!sets.length) return null
  return { id: `${now.getTime().toString(36)}-${s.dayId}`, meso: s.meso, week: s.weekIndex + 1, dayId: s.dayId, day: day.index + 1, date: localDate(now), sets, synced: false }
}

/** Ensimmäinen tekemätön treeni. null, kun meso on valmis. */
export function nextWorkout(program: Program, h: WorkoutHistory): { week: number; day: number } | null {
  for (let week = 0; week < program.weekCount; week++) {
    const day = program.days.findIndex(d => !h.hasDay(week, d.id))
    if (day >= 0) return { week, day }
  }
  return null
}
