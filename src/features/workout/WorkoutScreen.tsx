import { useEffect, useRef, useState } from 'react'
import MiniHeader from '../../components/MiniHeader'
import ExerciseCard from './ExerciseCard'
import type { Program, WorkoutHistory, WorkoutSession } from '../../domain/types'
import { isHandled } from '../../domain/results'
import { useSessionStore } from '../../state/sessionStore'
import type { TimerApi } from '../../hooks/useTimer'

interface Props {
  program: Program
  session: WorkoutSession
  history: WorkoutHistory
  timer: TimerApi
  onBack: () => void
  onSummary: () => void
  onEdit: () => void
}

function setProgress(program: Program, session: WorkoutSession) {
  const day = program.days.find(d => d.id === session.dayId)!
  let total = 0
  let done = 0
  for (const ex of day.exercises) {
    const r = session.results.find(rr => rr.exerciseId === ex.id)
    total += r?.sets.length ?? 0
    done += r?.sets.filter(isHandled).length ?? 0
  }
  return { total, done }
}

export default function WorkoutScreen({ program, session, history, timer, onBack, onSummary, onEdit }: Props) {
  const recordSet = useSessionStore(s => s.recordSet)
  const setKg = useSessionStore(s => s.setKg)
  const setActiveExercise = useSessionStore(s => s.setActiveExercise)

  const day = program.days.find(d => d.id === session.dayId)!
  const groups = day.groups
  const exById = (id: string) => day.exercises.find(e => e.id === id)!

  const currentGroupIdx = Math.max(
    0,
    groups.findIndex(g => g.exerciseIds.includes(session.activeExerciseId)),
  )
  const currentGroup = groups[currentGroupIdx]!
  const isFirst = currentGroupIdx === 0
  const isLast = currentGroupIdx === groups.length - 1
  const isSuperset = currentGroup.exerciseIds.length > 1

  // Slide-animaatio (nappi-triggeröity)
  const dirRef = useRef<'left' | 'right' | null>(null)
  const prevIdxRef = useRef(currentGroupIdx)
  const [cardClass, setCardClass] = useState('')

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (prevIdxRef.current !== currentGroupIdx) {
      const dir = dirRef.current
      if (dir === 'left') setCardClass('slide-from-right')
      else if (dir === 'right') setCardClass('slide-from-left')
      dirRef.current = null
      prevIdxRef.current = currentGroupIdx
      const t = setTimeout(() => setCardClass(''), 260)
      return () => clearTimeout(t)
    }
  }, [currentGroupIdx])

  function goNext() {
    if (isLast) {
      onSummary()
      return
    }
    dirRef.current = 'left'
    setActiveExercise(groups[currentGroupIdx + 1]!.exerciseIds[0]!)
  }
  function goPrev() {
    if (isFirst) return
    dirRef.current = 'right'
    setActiveExercise(groups[currentGroupIdx - 1]!.exerciseIds[0]!)
  }

  // ── Swipe liikkeiden välillä (tiukka vaakatunnistus, ei häiritse nappeja) ──
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  function onPointerDown(e: React.PointerEvent) {
    swipeStart.current = { x: e.clientX, y: e.clientY }
  }
  function onPointerUp(e: React.PointerEvent) {
    const s = swipeStart.current
    swipeStart.current = null
    if (!s) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (Math.abs(dx) < 70) return // liian lyhyt
    if (Math.abs(dx) < Math.abs(dy) * 2.5) return // ei selvästi vaakasuora
    if (dx < 0) goNext()
    else goPrev()
  }

  const { total, done } = setProgress(program, session)
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <>
      <MiniHeader program={program} weekIndex={session.weekIndex} dayIndex={day.index} onBack={onBack} onEdit={onEdit} />

      <div className="progress-wrap">
        <div className="progress-label">
          <span>Liike {currentGroupIdx + 1}/{groups.length}</span>
          <span>{done}/{total} settiä · {pct}%</span>
        </div>
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="dot-indicators">
        {groups.map((g, i) => (
          <button
            key={i}
            className={`dot${i === currentGroupIdx ? ' active' : ''}`}
            onClick={() => setActiveExercise(g.exerciseIds[0]!)}
            aria-label={`Ryhmä ${i + 1}`}
          />
        ))}
      </div>

      <div
        className={`swipe-area${cardClass ? ` ${cardClass}` : ''}`}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        {isSuperset && (
          <div className="superset-banner">
            ⚡ SUPERSET — {currentGroup.exerciseIds.map(id => exById(id).name).join(' / ')}
          </div>
        )}

        {currentGroup.exerciseIds.map(id => {
          const ex = exById(id)
          const result = session.results.find(r => r.exerciseId === id)!
          return (
            <ExerciseCard
              key={id}
              program={program}
              exercise={ex}
              weekIndex={session.weekIndex}
              dayId={session.dayId}
              result={result}
              history={history}
              onRecordSet={(setIndex, entry) => recordSet(id, setIndex, entry)}
              onKg={kg => setKg(id, kg)}
              onTimerStart={timer.start}
            />
          )
        })}
      </div>

      <div className="nav-wrap">
        <button className="nav-btn nav-btn-prev" onClick={goPrev} disabled={isFirst}>
          ← Edellinen
        </button>
        <button className={`nav-btn ${isLast ? 'nav-btn-finish' : 'nav-btn-next'}`} onClick={goNext}>
          {isLast ? 'Yhteenveto →' : 'Seuraava →'}
        </button>
      </div>
    </>
  )
}
