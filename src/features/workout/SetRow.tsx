import { useRef, useState, useEffect } from 'react'
import Stepper from './Stepper'
import type { SetEntry } from '../../domain/types'
import { isDone, isSkipped, entryReps, entryKg } from '../../domain/results'

const KG_STEP = 2.5

interface Props {
  label: string // "S1" | "BO"
  isBo?: boolean
  loadEditable: boolean
  baseKg: number // ohjelman kg-pohja (ilman kehonpainoa)
  loadLabel: string // "80 kg" | "+7.5 kg" | "bw"
  target: number
  entry: SetEntry
  onDone: (reps: number, kg: number) => void
  onUndo: () => void
  onSkip: () => void
  onTimerStart: () => void
}

export default function SetRow({
  label, isBo = false, loadEditable, baseKg, loadLabel, target, entry,
  onDone, onUndo, onSkip, onTimerStart,
}: Props) {
  const repsRef = useRef(target)
  const [customKg, setCustomKg] = useState<number | null>(null)
  const [kgEditOpen, setKgEditOpen] = useState(false)

  // Resetoi kg-muokkaus kun pohjapaino vaihtuu (navigointi liikkeiden välillä)
  useEffect(() => {
    setCustomKg(null)
    setKgEditOpen(false)
  }, [baseKg])

  const done = isDone(entry)
  const skipped = isSkipped(entry)
  const effectiveKg = customKg ?? baseKg
  const isCustomized = customKg !== null && customKg !== baseKg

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
    onDone(repsRef.current, effectiveKg)
    onTimerStart()
  }

  function toggleKg(e: React.MouseEvent) {
    e.stopPropagation()
    if (done || skipped || !loadEditable) return
    setKgEditOpen(o => !o)
  }

  function adjustKg(delta: number) {
    setCustomKg(prev => Math.max(0, (prev ?? baseKg) + delta))
  }

  const savedKg = entryKg(entry)
  const savedReps = entryReps(entry)

  const displayKgLabel = done
    ? savedKg != null ? `${savedKg} kg` : loadLabel
    : loadEditable && (isCustomized || kgEditOpen) ? `${effectiveKg} kg` : loadLabel

  let kgClass = 'set-kg-label'
  if (done) {
    kgClass += ' active-kg'
    if (savedKg != null && savedKg !== baseKg) kgClass += ' kg-custom'
  } else if (!skipped) {
    if (loadEditable) kgClass += ' kg-editable'
    if (isCustomized) kgClass += ' kg-custom'
    if (kgEditOpen) kgClass += ' kg-editing'
  }

  let circleClass = 'circle-btn'
  if (done) circleClass += ' done'
  else if (skipped) circleClass += ' skipped'

  const rowClass = `set-row${isBo ? ' is-bo' : ''}${done ? ' is-done' : ''}${skipped ? ' is-skipped' : ''}${kgEditOpen ? ' has-kg-edit' : ''}`

  return (
    <div className="set-row-wrap">
      <div className={rowClass}>
        <div className={`set-num${isBo ? ' bo-num' : ''}`}>{label}</div>

        <button className={kgClass} onClick={toggleKg} type="button">
          {displayKgLabel}
          {loadEditable && !done && !skipped && (
            <span className="kg-edit-icon">{kgEditOpen ? '▲' : '▼'}</span>
          )}
        </button>

        {skipped ? (
          <span className="set-skipped-label">Ohitettu</span>
        ) : (
          <Stepper
            initValue={done && savedReps != null ? savedReps : target}
            rMin={target}
            rMax={target}
            locked={done}
            onChange={handleStepperChange}
          />
        )}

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

        <button className={circleClass} onClick={handleCircle} type="button" aria-label={done ? 'Kumoa' : skipped ? 'Kumoa ohitus' : 'Kirjaa setti'}>
          {done && '✓'}
          {skipped && '−'}
        </button>
      </div>

      {kgEditOpen && (
        <div className="kg-edit-row">
          <button className="kg-edit-btn" onClick={() => adjustKg(-KG_STEP)} type="button">−</button>
          <span className="kg-edit-val">{effectiveKg} kg</span>
          <button className="kg-edit-btn" onClick={() => adjustKg(KG_STEP)} type="button">+</button>
        </div>
      )}
    </div>
  )
}
