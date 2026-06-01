import type { Program } from '../domain/types'

interface Props {
  program: Program
  weekIndex: number
  dayIndex: number
  onBack: () => void
}

export default function MiniHeader({ program, weekIndex, dayIndex, onBack }: Props) {
  const week = program.weeks[weekIndex]!
  return (
    <div className="mini-header">
      <div>
        <button className="mini-back-btn" onClick={onBack} aria-label="Takaisin aloitusnäkymään">
          ‹ {program.meso}
        </button>
        <div className="mini-title">Viikko {weekIndex + 1} · Päivä {dayIndex + 1}</div>
      </div>
      <img src={`${import.meta.env.BASE_URL}icon-192-v2.png`} alt="" className="mini-header-icon" />
      <div className="mini-rir">RIR {week.rir} · {week.sets ?? '–'} settiä</div>
    </div>
  )
}
