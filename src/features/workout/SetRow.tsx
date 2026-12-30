import { useRef, useState, useEffect } from 'react'
import { fmtKg } from '../../domain/selectors'
import Stepper from './Stepper'
import type { SetEntry } from '../../domain/types'
import { isDone, isSkipped, entryReps, entryKg } from '../../domain/results'

interface Props {
  loadEditable: boolean
  kg: number // liikkeen työpaino (ilman kehonpainoa)
  planKg: number
  step: number
  label: (kg: number) => string
  target: number
  rMin: number
  rMax: number
  onKg: (kg: number) => void
  entry: SetEntry
  onDone: (reps: number, kg: number) => void
  onUndo: () => void
  onSkip: () => void
  onTimerStart: () => void
}

export default function SetRow({
  loadEditable, kg, planKg, step, label, target, rMin, rMax, entry, onKg,
  onDone, onUndo, onSkip, onTimerStart,
}: Props) {
  const repsRef = useRef(target)
  const [kgEditOpen, setKgEditOpen] = useState(false)

  useEffect(() => { repsRef.current = target }, [target])

  const done = isDone(entry)
  const skipped = isSkipped(entry)
  const isCustomized = kg !== planKg

  function handleStepperChange(v: number) {
    repsRef.current = v
  }

  // Luotettava tap: onClick (ei pointer-leave-peruutusta, ei long-pressiä)
  function handleCircle() {
    if (done || skipped) {
      onUndo()
      return
    }
    setKgEditOpen(false)
    onDone(repsRef.current, kg)
    onTimerStart()
  }

  function toggleKg(e: React.MouseEvent) {
    e.stopPropagation()
    if (done || skipped || !loadEditable) return
    setKgEditOpen(o => !o)
  }

  function adjustKg(delta: number) {
    onKg(Math.max(0, kg + delta))
  }

  const savedKg = entryKg(entry)
  const savedReps = entryReps(entry)

  const displayKgLabel = label(done && savedKg != null ? savedKg : kg)

  let kgClass = 'set-kg-label'
  if (done) {
    kgClass += ' active-kg'
    if (savedKg != null && savedKg !== planKg) kgClass += ' kg-custom'
  } else if (!skipped) {
    if (loadEditable) kgClass += ' kg-editable'
    if (isCustomized) kgClass += ' kg-custom'
    if (kgEditOpen) kgClass += ' kg-editing'
  }

  let circleClass = 'circle-btn'
  if (done) circleClass += ' done'
  else if (skipped) circleClass += ' skipped'

  const rowClass = `set-row${done ? ' is-done' : ''}${skipped ? ' is-skipped' : ''}${kgEditOpen ? ' has-kg-edit' : ''}`

  return (
    <div className="set-row-wrap">
      <div className={rowClass}>
        <div className="set-left">
        <button className={kgClass} onClick={toggleKg} type="button">
          {displayKgLabel}
          {loadEditable && !done && !skipped && (
            <span className="kg-edit-icon">{kgEditOpen ? '▲' : '▼'}</span>
          )}
        </button>
        {/* Ohita (vain kun pending) — kompakti pilleri laatikon sisällä */}
        {!done && !skipped && (
          <button className="skip-pill" onClick={onSkip} type="button" aria-label="Ohita setti">
            ohita
          </button>
        )}
        {/* Kumoa ohitus */}
        {skipped && (
          <button className="skip-pill undo" onClick={onUndo} type="button" aria-label="Kumoa ohitus">
            kumoa
          </button>
        )}
        </div>

        {skipped ? (
          <span className="set-skipped-label">Ohitettu</span>
        ) : (
          <Stepper
            initValue={done && savedReps != null ? savedReps : target}
            rMin={rMin}
            rMax={rMax}
            locked={done}
            onChange={handleStepperChange}
          />
        )}

        <button className={circleClass} onClick={handleCircle} type="button" aria-label={done ? 'Kumoa' : skipped ? 'Kumoa ohitus' : 'Kirjaa setti'}>
          {done && '✓'}
          {skipped && '−'}
        </button>
      </div>

      {kgEditOpen && (
        <div className="kg-edit-row">
          <button className="kg-edit-btn" onClick={() => adjustKg(-step)} type="button" aria-label="Vähennä painoa">−</button>
          <span className="kg-edit-val">{fmtKg(kg)} kg</span>
          <button className="kg-edit-btn" onClick={() => adjustKg(step)} type="button" aria-label="Lisää painoa">+</button>
        </div>
      )}
    </div>
  )
}
