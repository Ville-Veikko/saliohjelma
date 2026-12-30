import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { Dumbbell, ClipboardList, TrendingUp, Settings } from 'lucide-react'
import { usePlanStore } from './state/planStore'
import { useLogStore } from './state/logStore'
import { useSettingsStore } from './state/settingsStore'
import { useSessionStore } from './state/sessionStore'
import { useUiStore } from './state/uiStore'
import { useTimer } from './hooks/useTimer'
import { b64decode, draftFrom, planFromLink, TEMPLATE, toProgram, type Plan } from './domain/plan'
import { historyFor } from './domain/log'
import type { Connection } from './api/archive'
import TimerBar from './components/TimerBar'
import StartScreen from './features/start/StartScreen'
import WorkoutScreen from './features/workout/WorkoutScreen'
import SummaryScreen from './features/summary/SummaryScreen'
import SettingsScreen from './features/settings/SettingsScreen'
import PlanScreen from './features/plan/PlanScreen'

const ProgressScreen = lazy(() => import('./features/progress/ProgressScreen'))

function connectionFromHash(code: string): Connection | null {
  try {
    const c = JSON.parse(b64decode(code)) as Connection
    return /^https:\/\/script\.google\.com\//.test(c.url) && typeof c.key === 'string' ? c : null
  } catch {
    return null
  }
}

export default function App() {
  const { plan, custom, draft, setPlan, setDraft, addCustom } = usePlanStore()
  const entries = useLogStore(s => s.entries)
  const bodyweight = useSettingsStore(s => s.bodyweight) ?? 84 // sama oletus kuin vanhassa historiassa
  const timer = useTimer(useSettingsStore(s => s.timerDuration))
  const { tab, setTab } = useUiStore()
  const { activeKey, sessions, start, exit, applyProgram } = useSessionStore()
  const [asked, setAsked] = useState<Connection | null>(null)
  const [notice, setNotice] = useState('')
  const [linkCount, setLinkCount] = useState(0)

  const program = useMemo(() => (plan ? toProgram(plan, custom) : null), [plan, custom])
  const history = useMemo(() => historyFor(entries, plan?.meso ?? ''), [entries, plan])
  const session = activeKey ? sessions[activeKey] ?? null : null

  useEffect(() => {
    void navigator.storage?.persist?.()
    void useLogStore.getState().importOld()
    const sync = () => { if (document.visibilityState === 'visible') void useLogStore.getState().sync() }
    const readHash = () => {
      const m = /^#(yhteys|ohjelma)=(.+)$/.exec(location.hash)
      if (!m) return
      window.history.replaceState(null, '', location.pathname)
      if (m[1] === 'yhteys') {
        const c = connectionFromHash(m[2]!)
        if (c) setAsked(c)
        else setNotice('Yhteyslinkki on viallinen. Kopioi se Sheetsistä uudelleen.')
        return
      }
      const link = planFromLink(m[2]!)
      if (!link) { setNotice('Ohjelmalinkki on viallinen. Pyydä uusi linkki.'); return }
      addCustom(link.custom)
      setDraft({ mode: 'new', plan: link.plan })
      setLinkCount(n => n + 1)
    }
    sync()
    readHash()
    window.addEventListener('online', sync)
    window.addEventListener('hashchange', readHash)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('hashchange', readHash)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [addCustom, setDraft])

  const openNew = () => setDraft({ mode: 'new', plan: draftFrom(plan ?? TEMPLATE, entries, custom) })
  const openEdit = () => { if (plan) setDraft({ mode: 'edit', plan }) }
  const commit = (p: Plan) => {
    setPlan(p)
    applyProgram(toProgram(p, usePlanStore.getState().custom))
    setTab('treeni')
    window.scrollTo(0, 0)
    void useLogStore.getState().sync()
  }

  const overlay = (
    <>
      {asked && (
        <div className="app-notice" role="alertdialog" aria-label="Sheets-yhteys">
          <p>Yhdistetäänkö sovellus Sheets-arkistoosi? Hyväksy vain, jos avasit linkin itse omasta taulukostasi.</p>
          <div className="plan-two">
            <button onClick={() => setAsked(null)}>Peruuta</button>
            <button className="plan-pri" onClick={() => { const c = asked; setAsked(null); void useLogStore.getState().connect(c).then(() => setNotice(useLogStore.getState().connection ? 'Sheets-arkisto on yhdistetty.' : `Yhdistäminen ei onnistunut: ${useLogStore.getState().error ?? ''}`)) }}>Yhdistä</button>
          </div>
        </div>
      )}
      {notice && <div className="app-notice" role="status"><p>{notice}</p><button onClick={() => setNotice('')}>Selvä</button></div>}
    </>
  )

  if (draft) {
    return (
      <>
        {overlay}
        <TimerBar timer={timer} />
        <PlanScreen key={linkCount} mode={draft.mode} initial={draft.plan} onCommit={commit} onCancel={() => setDraft(null)} />
      </>
    )
  }

  if (!program) {
    return (
      <>
        {overlay}
        <div className="start-screen">
          <div className="start-hero">
            <img src={`${import.meta.env.BASE_URL}icon-192-v2.png`} alt="" className="start-logo" />
            <div className="start-title">Saliohjelma</div>
          </div>
          <div className="start-sub">Suunnittele ensimmäinen meso. Pohjana on Meso 4/26 ja siinä nostamasi painot.</div>
          <button className="start-go ready" onClick={openNew}>Suunnittele meso</button>
        </div>
      </>
    )
  }

  const tabs = [
    ['treeni', 'Treeni', Dumbbell], ['yhteenveto', 'Yhteenveto', ClipboardList],
    ['kehitys', 'Kehitys', TrendingUp], ['asetukset', 'Asetukset', Settings],
  ] as const

  return (
    <>
      {overlay}
      <div className="main-content" style={{ '--mini-top': timer.visible ? '76px' : '0px' } as React.CSSProperties}>
        <TimerBar timer={timer} />
        {tab === 'treeni' && (session
          ? <WorkoutScreen program={program} session={session} history={history} timer={timer} onBack={exit} onSummary={() => setTab('yhteenveto')} onEdit={openEdit} />
          : <StartScreen key={`${program.meso}${entries.length}`} program={program} history={history} onStart={(w, d, fresh) => start(program, w, d, fresh)} onEdit={openEdit} onNew={openNew} />)}
        {tab === 'yhteenveto' && <SummaryScreen program={program} session={session} bodyweight={bodyweight} />}
        {tab === 'kehitys' && <Suspense fallback={<div className="hist-empty">Ladataan kaavioita…</div>}><ProgressScreen bodyweight={bodyweight} /></Suspense>}
        {tab === 'asetukset' && <SettingsScreen />}
      </div>
      <nav className="bottom-tabs">
        {tabs.map(([id, label, Icon]) => (
          <button key={id} className={`btab${tab === id ? ' active' : ''}`} onClick={() => { setTab(id); window.scrollTo(0, 0) }}><Icon size={22} /> {label}</button>
        ))}
      </nav>
    </>
  )
}
