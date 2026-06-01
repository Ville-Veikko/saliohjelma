import SetRow from './SetRow'
import type { Exercise, ExerciseResult, Program, SetEntry, WorkoutHistory } from '../../domain/types'
import { setsForWeek, baseKg, loadLabel, isLoadEditable } from '../../domain/selectors'
import { getSetTarget, getDisplayRange } from '../../domain/progression'
import { doneEntry, PENDING, SKIPPED } from '../../domain/results'

const BADGE_LABEL: Record<string, string> = { paalliike: 'Pääliike', lisaliike: 'Apuliike' }

interface Props {
  program: Program
  exercise: Exercise
  weekIndex: number
  dayIndex: number
  result: ExerciseResult
  history: WorkoutHistory | null
  onRecordSet: (setIndex: number, entry: SetEntry) => void
  onTimerStart: () => void
}

export default function ExerciseCard({
  program, exercise, weekIndex, dayIndex, result, history, onRecordSet, onTimerStart,
}: Props) {
  const week = program.weeks[weekIndex]!
  const numSets = setsForWeek(program, weekIndex, exercise)
  const label = loadLabel(exercise.load)
  const base = baseKg(exercise.load)
  const editable = isLoadEditable(exercise.load)

  const range = getDisplayRange(exercise.repsMin, exercise.repsMax, weekIndex)
  const rangeText = range.min === range.max ? `${range.min} toistoa` : `${range.min}–${range.max} toistoa`

  return (
    <div className="exercise-wrap">
      <div className="exercise-card">
        <div className="exercise-header">
          <div className="exercise-name">{exercise.name}</div>
          <div className="ex-right">
            <div className={`ex-badge badge-${exercise.role === 'paalliike' ? 'penkki' : 'apu'}`}>
              {BADGE_LABEL[exercise.role]}
            </div>
            <div className="ex-rir">RIR {week.rir}</div>
          </div>
        </div>

        <div className="info-row">
          <div className="info-box">
            <div className="info-label">Raskas</div>
            <div className="info-val">{label}</div>
            <div className="info-sub">{rangeText}</div>
          </div>
          <div className="info-box">
            <div className="info-label">Settiä</div>
            <div className="info-val">{numSets} kpl</div>
            <div className="info-sub">&nbsp;</div>
          </div>
        </div>

        {Array.from({ length: numSets }, (_, i) => {
          const target = getSetTarget({
            history,
            exerciseName: exercise.name,
            weekIndex,
            dayIndex,
            setIndex: i,
            baseline: exercise.repsMin,
          })
          return (
            <SetRow
              key={i}
              label={`S${i + 1}`}
              loadEditable={editable}
              baseKg={base}
              loadLabel={label}
              target={target}
              entry={result.sets[i] ?? PENDING}
              onDone={(reps, kg) => onRecordSet(i, doneEntry(reps, kg))}
              onUndo={() => onRecordSet(i, PENDING)}
              onSkip={() => onRecordSet(i, SKIPPED)}
              onTimerStart={onTimerStart}
            />
          )
        })}
      </div>
    </div>
  )
}
