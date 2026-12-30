import SetRow from './SetRow'
import type { Exercise, ExerciseResult, Program, SetEntry, WorkoutHistory } from '../../domain/types'
import { baseKg, isLoadEditable, kgLabel } from '../../domain/selectors'
import { getSetTarget, repRange, workingKg } from '../../domain/progression'
import { doneEntry, PENDING, SKIPPED } from '../../domain/results'

interface Props {
  program: Program
  exercise: Exercise
  weekIndex: number
  dayId: string
  result: ExerciseResult
  history: WorkoutHistory
  onRecordSet: (setIndex: number, entry: SetEntry) => void
  onKg: (kg: number) => void
  onTimerStart: () => void
}

export default function ExerciseCard({ program, exercise, weekIndex, dayId, result, history, onRecordSet, onKg, onTimerStart }: Props) {
  const range = repRange(exercise, weekIndex)
  const kg = result.kg ?? workingKg(history, exercise, weekIndex, dayId)
  const label = (v: number) => kgLabel(exercise.load, v)
  const prev = weekIndex > 0
    ? result.sets.map((_, i) => history.getSetReps(weekIndex - 1, dayId, exercise.ex, i)).filter(r => r != null)
    : []

  return (
    <div className="exercise-wrap">
      <div className="exercise-card">
        <div className="exercise-header">
          <div className="exercise-name">{exercise.name}</div>
          <div className="ex-right">
            <div className={`ex-badge badge-${exercise.role === 'paalliike' ? 'penkki' : 'apu'}`}>
              {exercise.role === 'paalliike' ? 'Pääliike' : 'Apuliike'}
            </div>
            <div className="ex-rir">RIR {program.weeks[weekIndex]!.rir}</div>
          </div>
        </div>

        <div className="info-row">
          <div className="info-box">
            <div className="info-label">Paino</div>
            <div className="info-val">{label(kg)}</div>
          </div>
          <div className="info-box">
            <div className="info-label">Tavoite</div>
            <div className="info-val">{range.min}–{range.max}</div>
          </div>
          <div className="info-box">
            <div className="info-label">Viime viikko</div>
            <div className="info-val">{prev.length ? prev.join(', ') : '–'}</div>
          </div>
        </div>

        {result.sets.map((entry, i) => (
          <SetRow
            key={i}
            loadEditable={isLoadEditable(exercise.load)}
            kg={kg}
            planKg={baseKg(exercise.load)}
            step={exercise.step}
            label={label}
            target={getSetTarget(history, exercise, weekIndex, dayId, i, kg)}
            rMin={range.min}
            rMax={range.max}
            entry={entry ?? PENDING}
            onKg={onKg}
            onDone={(reps, k) => onRecordSet(i, doneEntry(reps, k))}
            onUndo={() => onRecordSet(i, PENDING)}
            onSkip={() => onRecordSet(i, SKIPPED)}
            onTimerStart={onTimerStart}
          />
        ))}
      </div>
    </div>
  )
}
