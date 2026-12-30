import { useMemo, useState } from 'react'
import type { Program, WorkoutHistory } from '../../domain/types'
import { nextWorkout } from '../../domain/finish'
import { setsForWeek } from '../../domain/selectors'
import { touched, useSessionStore } from '../../state/sessionStore'

interface Props {
  program: Program
  history: WorkoutHistory
  onStart: (week: number, day: number, fresh?: boolean) => void
  onEdit: () => void
  onNew: () => void
}

export default function StartScreen({ program, history, onStart, onEdit, onNew }: Props) {
  const next = useMemo(() => nextWorkout(program, history), [program, history])
  const [week, setWeek] = useState(next?.week ?? 0)
  const [day, setDay] = useState(next?.day ?? 0)
  const sessions = useSessionStore(s => s.sessions)
  const open = useMemo(() => Object.values(sessions).find(s => s.meso === program.meso && touched(s)), [sessions, program])
  const openDay = open ? program.days.findIndex(d => d.id === open.dayId) : -1
  const isDone = (w: number, d: number) => history.hasDay(w, program.days[d]!.id)
  const selectedDone = isDone(week, day)

  return (
    <div className="start-screen">
      <div className="start-hero">
        <img src={`${import.meta.env.BASE_URL}icon-192-v2.png`} alt="" className="start-logo" />
        <div className="start-title">Saliohjelma</div>
      </div>
      <div className="start-sub">{program.meso}</div>

      {!next && (
        <div className="resume-banner">
          <div className="resume-text"><strong>Meso valmis</strong>Suunnittele seuraava tämän pohjalta</div>
          <button className="resume-btn" onClick={onNew}>Uusi meso</button>
        </div>
      )}
      {open && openDay >= 0 && (
        <div className="resume-banner">
          <div className="resume-text"><strong>Keskeneräinen treeni</strong>Viikko {open.weekIndex + 1} · Päivä {openDay + 1}</div>
          <button className="resume-btn" onClick={() => onStart(open.weekIndex, openDay)}>Jatka</button>
        </div>
      )}

      <div className="start-section">Viikko</div>
      <div className={`start-grid${program.weekCount % 3 === 1 ? ' four' : ''}`}>
        {program.weeks.map((w, i) => {
          const all = program.days.every((_, d) => isDone(i, d))
          return (
            <button key={i} aria-pressed={week === i} className={`start-btn${week === i ? ' selected' : ''}${all ? ' done' : ''}`} onClick={() => setWeek(i)}>
              <div className="start-btn-main">{all && '✓ '}Viikko {i + 1}</div>
              <div className="start-btn-sub">RIR {w.rir}</div>
            </button>
          )
        })}
      </div>

      <div className="start-section">Päivä</div>
      <div className="start-grid">
        {program.days.map((d, i) => (
          <button key={d.id} aria-pressed={day === i} className={`start-btn${day === i ? ' selected' : ''}${isDone(week, i) ? ' done' : ''}`} onClick={() => setDay(i)}>
            <div className="start-btn-main">{isDone(week, i) && '✓ '}Päivä {i + 1}</div>
            <div className="start-btn-sub">{d.exercises.reduce((n, e) => n + setsForWeek(program, week, e), 0)} settiä</div>
          </button>
        ))}
      </div>

      <button className="start-go ready" onClick={() => onStart(week, day, selectedDone)}>
        {selectedDone ? 'Tee treeni uudelleen' : 'Aloita treeni →'}
      </button>
      <div className="start-plan">
        <button onClick={onEdit}>Muokkaa ohjelmaa</button>
        <button onClick={onNew}>Uusi meso</button>
      </div>
    </div>
  )
}
