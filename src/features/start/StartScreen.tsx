import { useState, useMemo } from 'react'
import type { Program } from '../../domain/types'
import type { AsyncData } from '../../lib/async'
import type { WorkoutHistoryData } from '../../api/normalizeHistory'
import { useSessionStore, findResumableSession } from '../../state/sessionStore'

interface Props {
  program: Program
  history: AsyncData<WorkoutHistoryData>
  onStart: (week: number, day: number) => void
  onStartFresh: (week: number, day: number) => void
  onViewResults: (week: number, day: number) => void
}

export default function StartScreen({ program, history, onStart, onStartFresh, onViewResults }: Props) {
  const [selectedWeek, setSelectedWeek] = useState(-1)
  const [selectedDay, setSelectedDay] = useState(-1)
  // EI s.findResumable selektorissa — palauttaisi uuden objektin → render-silmukka (#185).
  const sessions = useSessionStore(s => s.sessions)
  const resumable = useMemo(() => findResumableSession(sessions, program), [sessions, program])

  const hist = history.status === 'success' ? history.data : null
  const ready = selectedWeek >= 0 && selectedDay >= 0

  const isDayInSheets = (w: number, d: number) => hist?.hasDay(w, d) ?? false
  const isWeekInSheets = (w: number) => program.days.every((_, d) => isDayInSheets(w, d))
  const selectedInSheets = ready && isDayInSheets(selectedWeek, selectedDay)

  return (
    <div className="start-screen">
      <div className="start-hero">
        <img src={`${import.meta.env.BASE_URL}icon-192-v2.png`} alt="Saliohjelma" className="start-logo" />
        <div className="start-title">Saliohjelma</div>
      </div>
      <div className="start-sub">{program.meso} · Valitse viikko ja päivä</div>

      {resumable && (
        <div className="resume-banner">
          <div className="resume-text">
            <strong>Keskeneräinen treeni</strong>
            Viikko {resumable.weekIndex + 1} · Päivä {resumable.dayIndex + 1}
          </div>
          <button className="resume-btn" onClick={() => onStart(resumable.weekIndex, resumable.dayIndex)}>
            Jatka →
          </button>
        </div>
      )}

      <div className="start-section">Viikko</div>
      <div className="start-grid">
        {program.weeks.map((w, i) => {
          const doneWeek = isWeekInSheets(i)
          return (
            <div
              key={i}
              className={`start-btn${selectedWeek === i ? ' selected' : ''}${doneWeek ? ' done' : ''}`}
              onClick={() => setSelectedWeek(i)}
            >
              <div className="start-btn-main">
                {doneWeek && <span className="done-check">✓ </span>}
                Viikko {i + 1}
              </div>
              <div className="start-btn-sub">RIR {w.rir}</div>
            </div>
          )
        })}
      </div>

      <div className="start-section">Päivä</div>
      <div className="start-grid">
        {program.days.map((day, d) => {
          const doneDay = selectedWeek >= 0 && isDayInSheets(selectedWeek, d)
          return (
            <div
              key={d}
              className={`start-btn${selectedDay === d ? ' selected' : ''}${doneDay ? ' done' : ''}`}
              onClick={() => setSelectedDay(d)}
            >
              <div className="start-btn-main">
                {doneDay && <span className="done-check">✓ </span>}
                Päivä {d + 1}
              </div>
              <div className="start-btn-sub">{day.exercises.length} liikettä</div>
            </div>
          )
        })}
      </div>

      {!ready ? (
        <button className="start-go" disabled>Aloita treeni →</button>
      ) : selectedInSheets ? (
        <div className="start-saved-area">
          <div className="start-saved-label">✓ Tallennettu Sheetsiin</div>
          <div className="start-saved-btns">
            <button className="start-go ready start-go-view" onClick={() => onViewResults(selectedWeek, selectedDay)}>
              Katso tulokset
            </button>
            <button className="start-go-fresh" onClick={() => onStartFresh(selectedWeek, selectedDay)}>
              Aloita alusta
            </button>
          </div>
        </div>
      ) : (
        <button className="start-go ready" onClick={() => onStart(selectedWeek, selectedDay)}>
          Aloita treeni →
        </button>
      )}
    </div>
  )
}
