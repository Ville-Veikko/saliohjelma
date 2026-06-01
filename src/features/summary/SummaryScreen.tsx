import { useState } from 'react'
import type { Exercise, LoadKind, Program, WorkoutSession } from '../../domain/types'
import { epley } from '../../domain/epley'
import { loadLabel } from '../../domain/selectors'
import { entryReps, entryKg } from '../../domain/results'
import type { AsyncData } from '../../lib/async'
import type { NormalizedTulos, WorkoutHistoryData } from '../../api/normalizeHistory'
import { saveSession } from '../../api/sheets'
import { useSessionStore } from '../../state/sessionStore'

interface Props {
  program: Program
  session: WorkoutSession | null
  bodyweight: number | null
  history: AsyncData<WorkoutHistoryData>
  initialWeek: number
  onSaved: () => void
}

/** Todellinen kg 1RM-laskentaan: external = sellaisenaan, bw-liikkeet + kehonpaino. */
function epleyKg(load: LoadKind, storedKg: number, bw: number | null): number {
  return load.kind === 'external' ? storedKg : (bw ?? 0) + storedKg
}

function buildSessionRows(program: Program, session: WorkoutSession, bw: number | null) {
  const day = program.days[session.dayIndex]!
  return day.exercises.map(ex => {
    const r = session.results.find(rr => rr.exerciseId === ex.id)
    const done = (r?.sets ?? [])
      .map(e => ({ reps: entryReps(e), kg: entryKg(e) }))
      .filter((d): d is { reps: number; kg: number } => d.reps != null && d.kg != null)
    const epleys = done.map(d => epley(epleyKg(ex.load, d.kg, bw), d.reps)).filter((e): e is number => e != null)
    const best1rm = epleys.length ? Math.max(...epleys) : null
    const hasCustom = done.some(d => d.kg !== plannedKg(ex.load))
    const setsStr = done.length
      ? hasCustom ? done.map(d => `${d.reps}@${d.kg}`).join(' / ') : done.map(d => d.reps).join(' / ')
      : '—'
    const prefix = hasCustom ? '' : `${loadLabel(ex.load)} · `
    return { name: ex.name, detail: `${prefix}${setsStr}`, best1rm }
  })
}

function plannedKg(load: LoadKind): number {
  return load.kind === 'external' ? load.kg : load.kind === 'bodyweight_plus' ? load.addKg : 0
}

function fmtSets(t: NormalizedTulos | null, numSets: number): string {
  if (!t) return '—'
  const vals = t.sets.slice(0, numSets)
  if (vals.every(v => v == null)) return '—'
  return vals.map(v => (typeof v === 'number' ? String(v) : '?')).join('/')
}

/** Liike-indeksi nimellä: missä päivissä kukin liike esiintyy. */
function buildIndex(program: Program) {
  const map = new Map<string, { role: Exercise['role']; load: LoadKind; days: number[] }>()
  program.days.forEach((day, di) => {
    for (const ex of day.exercises) {
      const cur = map.get(ex.name)
      if (cur) cur.days.push(di)
      else map.set(ex.name, { role: ex.role, load: ex.load, days: [di] })
    }
  })
  return map
}

export default function SummaryScreen({ program, session, bodyweight, history, initialWeek, onSaved }: Props) {
  const [saved, setSaved] = useState(false)
  const [histWeek, setHistWeek] = useState(initialWeek)
  const clear = useSessionStore(s => s.clear)

  const hist = history.status === 'success' ? history.data : null
  const index = buildIndex(program)
  const mainNames = [...index].filter(([, v]) => v.role === 'paalliike').map(([n]) => n)
  const auxNames = [...index].filter(([, v]) => v.role === 'lisaliike').map(([n]) => n)

  function handleSave() {
    if (!session || saved) return
    saveSession(program, session)
    clear(session.meso, session.weekIndex, session.dayIndex)
    setSaved(true)
    onSaved()
  }

  function bestForWeek(name: string, load: LoadKind, days: number[]): number | null {
    if (!hist) return null
    let best: number | null = null
    for (const d of days) {
      const t = hist.getTulos(histWeek, d, name)
      if (!t || t.raskasKg == null) continue
      const kg = epleyKg(load, t.raskasKg, bodyweight)
      for (const reps of t.sets) {
        if (reps == null) continue
        const e = epley(kg, reps)
        if (e && (best == null || e > best)) best = e
      }
    }
    return best
  }

  const numSets = program.weeks[histWeek]?.sets ?? 3

  return (
    <div className="screen">
      {session ? (
        <>
          <div className="screen-title">Päivän yhteenveto</div>
          <div className="screen-sub">
            Päivä {session.dayIndex + 1} · Viikko {session.weekIndex + 1} · RIR {program.weeks[session.weekIndex]!.rir}
          </div>
          {buildSessionRows(program, session, bodyweight).map((row, i) => (
            <div key={i} className="sum-row">
              <div>
                <div className="sum-liike">{row.name}</div>
                <div className="sum-detail">{row.detail}</div>
              </div>
              <div className="sum-epley">{row.best1rm ? `Paras 1RM: ${row.best1rm} kg` : '—'}</div>
            </div>
          ))}
          <button className={`save-btn${saved ? ' saved' : ''}`} onClick={handleSave} disabled={saved}>
            {saved ? '✓ Tallennettu!' : 'Tallenna Sheetsiin →'}
          </button>
          <div className={`save-status${saved ? ' ok' : ''}`}>
            {saved ? 'Tarkista Sheetsistä että luvut tallentuivat oikein' : ''}
          </div>
        </>
      ) : (
        <>
          <div className="screen-title">Yhteenveto</div>
          <div className="screen-sub">Ei käynnissä olevaa treeniä</div>
        </>
      )}

      <div className="hist-section-title">Selaa aiempia treenejä</div>

      {history.status === 'loading' ? (
        <div className="hist-empty">Ladataan historiaa…</div>
      ) : history.status === 'error' ? (
        <div className="hist-empty">Historian lataus epäonnistui</div>
      ) : (
        <>
          <div className="hist-selector-row">
            <div className="hist-grid">
              {program.weeks.map((_, i) => (
                <button
                  key={i}
                  className={`hist-btn${histWeek === i ? ' selected' : ''}`}
                  onClick={() => setHistWeek(i)}
                >
                  V{i + 1}
                </button>
              ))}
            </div>
          </div>

          {mainNames.map(name => {
            const info = index.get(name)!
            const best = bestForWeek(name, info.load, info.days)
            return (
              <div key={name} className="hist-card">
                <div className="hist-card-title">
                  {name}
                  {best && <span className="hist-best1rm">{best} kg</span>}
                </div>
                {info.days.map(d => {
                  const t = hist?.getTulos(histWeek, d, name) ?? null
                  return (
                    <div key={d} className="hist-aux-row">
                      <span className="hist-aux-label">P{d + 1}</span>
                      <span className="hist-aux-name">{loadLabel(info.load)}</span>
                      <span className="hist-aux-detail">{fmtSets(t, numSets)}</span>
                    </div>
                  )
                })}
              </div>
            )
          })}

          {auxNames.map(name => {
            const info = index.get(name)!
            return (
              <div key={name} className="hist-card">
                <div className="hist-card-title">{name}</div>
                {info.days.map(d => {
                  const t = hist?.getTulos(histWeek, d, name) ?? null
                  return (
                    <div key={d} className="hist-aux-row">
                      <span className="hist-aux-label">P{d + 1}</span>
                      <span className="hist-aux-detail">{fmtSets(t, numSets)}</span>
                    </div>
                  )
                })}
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}
