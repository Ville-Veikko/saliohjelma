import { useMemo, useState } from 'react'
import type { Program, WorkoutSession } from '../../domain/types'
import { epley } from '../../domain/epley'
import { fmtKg } from '../../domain/selectors'
import { lookup } from '../../domain/catalog'
import { sortLog, type LogEntry, type LogSet } from '../../domain/log'
import { finishSession } from '../../domain/finish'
import { useSessionStore } from '../../state/sessionStore'
import { useLogStore } from '../../state/logStore'

function byExercise(sets: LogSet[]) {
  const map = new Map<string, LogSet[]>()
  for (const s of sets) map.set(s.ex, [...(map.get(s.ex) ?? []), s])
  return [...map.values()]
}

function Rows({ sets, bodyweight }: { sets: LogSet[]; bodyweight: number | null }) {
  return byExercise(sets).map(list => {
    const load = lookup(list[0]!.ex).load
    const same = list.every(s => s.kg === list[0]!.kg)
    const kg = (v: number) => (load === 'external' ? `${fmtKg(v)} kg` : v ? `+${fmtKg(v)} kg` : 'oma paino')
    const best = load === 'body' || (load === 'plus' && !bodyweight)
      ? null
      : Math.max(...list.map(s => epley(s.kg + (load === 'plus' ? bodyweight! : 0), s.reps) ?? 0))
    return (
      <div key={list[0]!.ex} className="sum-row">
        <div>
          <div className="sum-liike">{list[0]!.name}</div>
          <div className="sum-detail">{same ? `${kg(list[0]!.kg)} · ${list.map(s => s.reps).join(' / ')}` : list.map(s => `${s.reps} × ${kg(s.kg)}`).join(' / ')}</div>
        </div>
        {best ? <div className="sum-epley">1RM {fmtKg(best)} kg</div> : null}
      </div>
    )
  })
}

export function SyncText() {
  const { connection, busy, error, entries } = useLogStore()
  const waiting = entries.filter(e => !e.synced).length
  if (!connection) return <>Tallessa puhelimessa. Sheets-arkistoa ei ole vielä yhdistetty.</>
  if (busy) return <>Lähetetään Sheetsiin…</>
  if (waiting) return <>Tallessa puhelimessa. {waiting === 1 ? '1 treeni' : `${waiting} treeniä`} odottaa lähetystä Sheetsiin{error ? ` (${error})` : ''}.</>
  return <>Kaikki treenit ovat tallessa puhelimessa ja Sheetsissä.</>
}

const title = (e: LogEntry) =>
  `${e.meso} · V${e.week} · Päivä ${e.day}${e.date ? ` · ${e.date.split('-').reverse().map(Number).join('.')}` : ''}`

export default function SummaryScreen({ program, session, bodyweight }: { program: Program; session: WorkoutSession | null; bodyweight: number | null }) {
  const entries = useLogStore(s => s.entries)
  const add = useLogStore(s => s.add)
  const clearActive = useSessionStore(s => s.clearActive)
  const [saved, setSaved] = useState(false)
  const [limit, setLimit] = useState(12)
  const list = useMemo(() => sortLog(entries).reverse(), [entries])
  const preview = session ? finishSession(program, session) : null
  const day = session ? program.days.findIndex(d => d.id === session.dayId) + 1 : 0
  const pending = session ? session.results.flatMap(r => r.sets).filter(s => s.status === 'pending').length : 0

  function save() {
    if (!preview) return
    add(preview)
    clearActive()
    setSaved(true)
    window.scrollTo(0, 0)
  }

  return (
    <div className="screen">
      {session ? (
        <>
          <div className="screen-title">Päivän yhteenveto</div>
          <div className="screen-sub">Viikko {session.weekIndex + 1} · Päivä {day} · RIR {program.weeks[session.weekIndex]!.rir}</div>
          {preview ? <Rows sets={preview.sets} bodyweight={bodyweight} /> : <div className="hist-empty">Et ole vielä kirjannut settejä.</div>}
          <button className="save-btn" onClick={save} disabled={!preview}>Tallenna treeni</button>
          {pending > 0 && preview && <div className="save-status">{pending} settiä on kirjaamatta</div>}
        </>
      ) : (
        <>
          <div className="screen-title">{saved ? '✓ Treeni tallennettu' : 'Yhteenveto'}</div>
          <div className="screen-sub"><SyncText /></div>
        </>
      )}

      <div className="hist-section-title">Aiemmat treenit</div>
      {!list.length && <div className="hist-empty">Tallennetut treenit näkyvät täällä.</div>}
      {list.slice(0, limit).map((e, i) => (
        <details key={e.id} className="hist-card" open={saved && i === 0}>
          <summary className="hist-card-title">{title(e)}</summary>
          <Rows sets={e.sets} bodyweight={bodyweight} />
        </details>
      ))}
      {list.length > limit && <button className="plan-add" onClick={() => setLimit(limit + 12)}>Näytä lisää</button>}
    </div>
  )
}
