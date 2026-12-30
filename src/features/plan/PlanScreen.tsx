import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { customExercise, CATALOG, GROUPS, lookup, type Group } from '../../domain/catalog'
import { extraSet, makeExercise, planProblem, rirFor, type Plan, type PlanDay, type PlanExercise } from '../../domain/plan'
import { lastSets } from '../../domain/log'
import { fmtKg } from '../../domain/selectors'
import { useLogStore } from '../../state/logStore'
import { usePlanStore } from '../../state/planStore'

interface Props {
  mode: 'new' | 'edit'
  initial: Plan
  onCommit: (p: Plan) => void
  onCancel: () => void
}
type Panel =
  | { kind: 'edit'; b: number; i: number }
  | { kind: 'pick'; as: 'add' | 'swap' | 'pair'; b: number; i: number }
  | { kind: 'removeDay' }
  | { kind: 'review' }
  | null

function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} className="plan-sheet" aria-label={label} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose() }}>
      {children}
    </dialog>
  )
}

function Step({ label, value, onMinus, onPlus, minusOff, plusOff }: { label: string; value: string; onMinus: () => void; onPlus: () => void; minusOff?: boolean; plusOff?: boolean }) {
  return (
    <div className="plan-step">
      <span>{label}</span>
      <div>
        <button onClick={onMinus} disabled={minusOff} aria-label={`${label}: vähennä`}>−</button>
        <b>{value}</b>
        <button onClick={onPlus} disabled={plusOff} aria-label={`${label}: lisää`}>+</button>
      </div>
    </div>
  )
}

export default function PlanScreen({ mode, initial, onCommit, onCancel }: Props) {
  const log = useLogStore(s => s.entries)
  const custom = usePlanStore(s => s.custom)
  const addCustom = usePlanStore(s => s.addCustom)
  const setDraft = usePlanStore(s => s.setDraft)
  const [plan, setPlan] = useState(initial)
  const [undo, setUndo] = useState<Plan[]>([])
  const [week, setWeek] = useState(0)
  const [dayPick, setDay] = useState(0)
  const [panel, setPanel] = useState<Panel>(null)
  const [group, setGroup] = useState<Group | ''>('')
  const [query, setQuery] = useState('')

  const dayIdx = Math.min(dayPick, plan.days.length - 1)
  const day = plan.days[dayIdx]!
  const w = Math.min(week, plan.weeks - 1)
  useEffect(() => { setDraft({ mode, plan }) }, [mode, plan, setDraft])

  const change = (next: Plan) => { setUndo(u => [...u.slice(-29), plan]); setPlan(next) }
  const changeDay = (f: (blocks: PlanExercise[][]) => PlanExercise[][]) =>
    change({ ...plan, days: plan.days.map((d, i) => (i === dayIdx ? { ...d, blocks: f(d.blocks) } : d)) })
  const patch = (b: number, i: number, p: Partial<PlanExercise>) =>
    changeDay(bl => bl.map((x, bi) => (bi === b ? x.map((e, ei) => (ei === i ? { ...e, up: false, ...p } : e)) : x)))

  const setsOf = (e: PlanExercise) => e.sets + extraSet(lookup(e.ex, custom).main, plan.weeks, w)
  const total = (d: PlanDay) => d.blocks.flat().reduce((n, e) => n + setsOf(e), 0)
  const kgText = (e: PlanExercise) => {
    const load = lookup(e.ex, custom).load
    return load === 'body' || (load === 'plus' && !e.kg) ? 'oma paino' : `${load === 'plus' ? '+' : ''}${fmtKg(e.kg)} kg`
  }
  const lastText = (ex: string) => {
    const s = lastSets(log, ex)
    return s ? `${s[0]!.kg ? `${fmtKg(s[0]!.kg)} kg: ` : ''}${s.map(x => x.reps).join(', ')}` : null
  }

  const volume = useMemo(() => {
    const g = new Map<string, number>()
    for (const e of plan.days.flatMap(d => d.blocks.flat())) {
      const c = lookup(e.ex, custom)
      g.set(c.group, (g.get(c.group) ?? 0) + e.sets + extraSet(c.main, plan.weeks, w))
    }
    return g
  }, [plan, custom, w])
  const maxVol = Math.max(1, ...volume.values())
  const n = total(day)
  const problem = planProblem(plan)
  const taken = mode === 'new' && log.some(e => e.meso === plan.meso.trim())

  const openPicker = (as: 'add' | 'swap' | 'pair', b = 0, i = 0) => {
    setQuery('')
    setGroup(as === 'swap' ? lookup(day.blocks[b]![i]!.ex, custom).group : '')
    setPanel({ kind: 'pick', as, b, i })
  }
  const choose = (ex: string) => {
    if (panel?.kind !== 'pick') return
    const { as, b, i } = panel
    const e = makeExercise(ex, log, usePlanStore.getState().custom)
    changeDay(bl => as === 'add' ? [...bl, [e]] : bl.map((x, bi) => (bi !== b ? x : as === 'pair' ? [...x, e] : x.map((o, ei) => (ei === i ? e : o)))))
    setPanel(null)
  }
  const move = (b: number, d: number) => {
    changeDay(bl => { const c = [...bl]; [c[b], c[b + d]] = [c[b + d]!, c[b]!]; return c })
    setPanel(p => (p?.kind === 'edit' ? { ...p, b: b + d } : p))
  }
  const addDay = () => {
    const id = String(Math.max(0, ...plan.days.map(d => parseInt(d.id, 10) || 0)) + 1)
    change({ ...plan, days: [...plan.days, { id, blocks: [] }] })
    setDay(plan.days.length)
  }

  const used = new Set(day.blocks.flat().map(e => e.ex))
  const all = [...CATALOG, ...custom]
  const found = all
    .filter(c => !used.has(c.id) && (!group || c.group === group) && c.name.toLowerCase().includes(query.trim().toLowerCase()))
    .map(c => ({ c, last: lastText(c.id) }))
    .sort((a, b) => Number(!!b.last) - Number(!!a.last))
  const canCreate = query.trim().length > 2 && !all.some(c => c.name.toLowerCase() === query.trim().toLowerCase())

  const cur = panel?.kind === 'edit' ? day.blocks[panel.b]?.[panel.i] : undefined

  return (
    <div className="plan">
      <div className="plan-top">
        <button onClick={onCancel}>Peruuta</button>
        <button onClick={() => { setPlan(undo.at(-1)!); setUndo(u => u.slice(0, -1)) }} disabled={!undo.length}>Kumoa</button>
      </div>
      {mode === 'new' ? (
        <input className="plan-name" value={plan.meso} maxLength={40} aria-label="Meson nimi" onChange={e => setPlan({ ...plan, meso: e.target.value })} />
      ) : <h1>{plan.meso}</h1>}
      <p className="plan-mut">{mode === 'new' ? 'Pohjana edellinen ohjelma ja viimeiset painosi' : 'Tehdyt treenit säilyvät muutoksista huolimatta'}</p>

      <Step label="Meson pituus" value={`${plan.weeks} viikkoa`} minusOff={plan.weeks < 3} plusOff={plan.weeks > 7}
        onMinus={() => change({ ...plan, weeks: plan.weeks - 1 })} onPlus={() => change({ ...plan, weeks: plan.weeks + 1 })} />
      <Step label="Treenejä viikossa" value={plan.days.length === 1 ? '1 päivä' : `${plan.days.length} päivää`} minusOff={plan.days.length < 2} plusOff={plan.days.length > 5}
        onMinus={() => setPanel({ kind: 'removeDay' })} onPlus={addDay} />

      <div className="plan-seg">
        {Array.from({ length: plan.weeks }, (_, i) => (
          <button key={i} aria-pressed={i === w} onClick={() => setWeek(i)}>V{i + 1}<small>RIR {rirFor(plan.weeks, i)}</small></button>
        ))}
      </div>
      <div className="plan-seg">
        {plan.days.map((d, i) => (
          <button key={d.id} aria-pressed={i === dayIdx} onClick={() => setDay(i)}>Päivä {i + 1}<small>{total(d)}{plan.days.length < 5 && ' settiä'}</small></button>
        ))}
      </div>
      <div className={`plan-vol${n > 30 ? ' high' : ''}`}>
        <b>{n} settiä</b>
        <span>{!n ? 'Tyhjä päivä, lisää liikkeitä' : n > 30 ? 'Pitkä treeni, harkitse karsimista' : 'Sopiva määrä yhteen treeniin'}</span>
      </div>

      {day.blocks.map((block, b) => (
        <section key={block[0]!.uid} className={`plan-block${block[1] ? ' pair' : ''}`}>
          {block[1] && <div className="plan-tag">Superset</div>}
          {block.map((e, i) => (
            <button key={e.uid} className="plan-ex" onClick={() => setPanel({ kind: 'edit', b, i })}>
              <b>{lookup(e.ex, custom).name}</b><i>{kgText(e)}</i>
              <span className={e.up ? 'up' : ''}>{e.up ? 'Paino nousi, tavoite täyttyi' : lastText(e.ex) ?? 'Ei aiempia tuloksia'}</span>
              <span>{setsOf(e)} × {e.lo}–{e.hi}</span>
            </button>
          ))}
        </section>
      ))}
      <button className="plan-add" onClick={() => openPicker('add')}>Lisää liike</button>

      <h2>Settejä viikossa {w + 1}</h2>
      {GROUPS.map(g => (
        <div key={g} className="plan-bar">
          <span>{g}</span><div><div style={{ width: `${(100 * (volume.get(g) ?? 0)) / maxVol}%` }} /></div><span>{volume.get(g) ?? 0}</span>
        </div>
      ))}

      <div className="plan-go"><button className="plan-pri" onClick={() => setPanel({ kind: 'review' })}>{mode === 'new' ? 'Tarkista ja ota käyttöön' : 'Tarkista ja tallenna'}</button></div>

      {panel && (
        <Sheet label="Ohjelman muokkaus" onClose={() => setPanel(null)}>
          {panel.kind === 'edit' && cur && (
            <>
              <div className="plan-top"><div><h1>{lookup(cur.ex, custom).name}</h1><p className="plan-mut">{lastText(cur.ex) ? `Viimeksi ${lastText(cur.ex)}` : 'Ei aiempia tuloksia'}</p></div><button onClick={() => setPanel(null)}>Valmis</button></div>
              {lookup(cur.ex, custom).load !== 'body' && (
                <Step label="Paino" value={kgText(cur)} minusOff={cur.kg <= 0}
                  onMinus={() => patch(panel.b, panel.i, { kg: Math.max(0, cur.kg - lookup(cur.ex, custom).step) })}
                  onPlus={() => patch(panel.b, panel.i, { kg: cur.kg + lookup(cur.ex, custom).step })} />
              )}
              <Step label="Settejä" value={String(cur.sets)} minusOff={cur.sets < 2} plusOff={cur.sets > 7}
                onMinus={() => patch(panel.b, panel.i, { sets: cur.sets - 1, up: cur.up })} onPlus={() => patch(panel.b, panel.i, { sets: cur.sets + 1, up: cur.up })} />
              <Step label="Toistoja" value={`${cur.lo}–${cur.hi}`} minusOff={cur.lo < 2} plusOff={cur.hi > 49}
                onMinus={() => patch(panel.b, panel.i, { lo: cur.lo - 1, hi: cur.hi - 1, up: cur.up })} onPlus={() => patch(panel.b, panel.i, { lo: cur.lo + 1, hi: cur.hi + 1, up: cur.up })} />
              <div className="plan-two">
                <button onClick={() => openPicker('swap', panel.b, panel.i)}>Vaihda liike</button>
                {day.blocks[panel.b]!.length > 1
                  ? <button onClick={() => { changeDay(bl => bl.flatMap((x, i) => (i === panel.b ? x.map(e => [e]) : [x]))); setPanel(null) }}>Pura superset</button>
                  : <button onClick={() => openPicker('pair', panel.b)}>Lisää pari</button>}
                <button disabled={panel.b === 0} onClick={() => move(panel.b, -1)}>Siirrä ylös</button>
                <button disabled={panel.b === day.blocks.length - 1} onClick={() => move(panel.b, 1)}>Siirrä alas</button>
              </div>
              <button className="plan-red" onClick={() => { changeDay(bl => bl.map((x, i) => (i === panel.b ? x.filter((_, j) => j !== panel.i) : x)).filter(x => x.length)); setPanel(null) }}>Poista liike</button>
            </>
          )}

          {panel.kind === 'pick' && (
            <>
              <div className="plan-top"><h1>{{ add: 'Lisää liike', swap: 'Vaihda liike', pair: 'Valitse pari' }[panel.as]}</h1><button onClick={() => setPanel(null)}>Peruuta</button></div>
              <input className="plan-search" type="search" placeholder="Hae liikettä" aria-label="Hae liikettä" value={query} onChange={e => { setQuery(e.target.value); if (e.target.value) setGroup('') }} />
              <div className="plan-chips">
                <button aria-pressed={!group} onClick={() => setGroup('')}>Kaikki</button>
                {GROUPS.map(g => <button key={g} aria-pressed={group === g} onClick={() => setGroup(g)}>{g}</button>)}
              </div>
              {found.map(({ c, last }) => <button key={c.id} className="plan-pick" onClick={() => choose(c.id)}><b>{c.name}</b><span>{last ?? c.group}</span></button>)}
              {canCreate && (
                <div className="plan-new">
                  <p>Lisää oma liike <b>{query.trim()}</b> ryhmään</p>
                  <div className="plan-chips">{GROUPS.map(g => <button key={g} onClick={() => { const c = customExercise(query, g); addCustom([c]); choose(c.id) }}>{g}</button>)}</div>
                </div>
              )}
            </>
          )}

          {panel.kind === 'removeDay' && (
            <>
              <div className="plan-top"><h1>Minkä päivän poistat?</h1><button onClick={() => setPanel(null)}>Peruuta</button></div>
              {plan.days.map((d, i) => (
                <button key={d.id} className="plan-pick" onClick={() => { change({ ...plan, days: plan.days.filter(x => x.id !== d.id) }); setDay(Math.max(0, dayIdx > i || dayIdx === plan.days.length - 1 ? dayIdx - 1 : dayIdx)); setPanel(null) }}>
                  <div><b>Päivä {i + 1}</b><p className="plan-mut">{d.blocks.flat().map(e => lookup(e.ex, custom).name).join(', ') || 'Ei liikkeitä'}</p></div><span className="plan-redtext">Poista</span>
                </button>
              ))}
              <p className="plan-mut">Voit perua poiston Kumoa-napilla.</p>
            </>
          )}

          {panel.kind === 'review' && (
            <>
              <div className="plan-top"><h1>{plan.meso}</h1><button onClick={() => setPanel(null)}>Takaisin</button></div>
              {plan.days.map((d, i) => (
                <div key={d.id} className="plan-review"><b>Päivä {i + 1}</b>{d.blocks.map(b => <p key={b[0]!.uid}>{b.map(e => `${lookup(e.ex, custom).name} ${kgText(e)}`).join(' + ')}</p>)}</div>
              ))}
              {(problem || taken) && <p className="plan-redtext">{problem ?? 'Tämän niminen meso on jo tehty. Vaihda nimi.'}</p>}
              <button className="plan-pri" disabled={!!problem || taken} onClick={() => onCommit({ ...plan, meso: plan.meso.trim() })}>{mode === 'new' ? 'Ota käyttöön' : 'Tallenna muutokset'}</button>
            </>
          )}
        </Sheet>
      )}
    </div>
  )
}
