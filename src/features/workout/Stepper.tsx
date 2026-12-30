import { useState, useEffect } from 'react'
import { stepperColor } from '../../domain/epley'

interface Props {
  initValue: number
  rMin: number
  rMax: number
  locked: boolean
  onChange: (v: number) => void
}

/** Toistosyötin (−/luku/+). Hallinnoi arvon omassa tilassaan. */
export default function Stepper({ initValue, rMin, rMax, locked, onChange }: Props) {
  const [value, setValue] = useState(initValue)

  useEffect(() => {
    setValue(initValue)
  }, [initValue])

  function change(delta: number) {
    if (locked) return
    setValue(prev => {
      const next = Math.max(1, Math.min(100, prev + delta))
      onChange(next)
      return next
    })
  }

  const colorClass = locked ? stepperColor(value, rMin, rMax, false) : 'color-target'

  return (
    <div className="stepper">
      <button className="step-btn" onClick={() => change(-1)} disabled={locked} aria-label="Vähennä">−</button>
      <div className={`step-number ${colorClass}`}>{value}</div>
      <button className="step-btn" onClick={() => change(1)} disabled={locked} aria-label="Lisää">+</button>
    </div>
  )
}
