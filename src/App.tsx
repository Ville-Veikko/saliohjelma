import { Suspense, lazy, useEffect } from 'react'
import { Dumbbell, ClipboardList, TrendingUp, Settings } from 'lucide-react'
import { useProgramStore } from './state/programStore'
import { useHistoryStore } from './state/historyStore'
import { useSettingsStore } from './state/settingsStore'
import { useSessionStore } from './state/sessionStore'
import { useUiStore, type Tab } from './state/uiStore'
import { useTimer } from './hooks/useTimer'
import TimerBar from './components/TimerBar'
import StartScreen from './features/start/StartScreen'
import WorkoutScreen from './features/workout/WorkoutScreen'
import SummaryScreen from './features/summary/SummaryScreen'
import SettingsScreen from './features/settings/SettingsScreen'

// Chart.js vain Kehitys-välilehdellä → oma chunk, kevyempi precache
const ProgressScreen = lazy(() => import('./features/progress/ProgressScreen'))

function Centered({ children, color = '#666' }: { children: React.ReactNode; color?: string }) {
  return <div style={{ padding: 32, color, fontSize: 14 }}>{children}</div>
}

export default function App() {
  const { status, program, errors, load } = useProgramStore()
  const history = useHistoryStore(s => s.history)
  const epley = useHistoryStore(s => s.epley)
  const body = useHistoryStore(s => s.body)
  const fetchAll = useHistoryStore(s => s.fetchAll)
  const refetchHistory = useHistoryStore(s => s.refetchHistory)

  const timerDuration = useSettingsStore(s => s.timerDuration)
  const bodyweight = useSettingsStore(s => s.bodyweight)
  const timer = useTimer(timerDuration)

  const tab = useUiStore(s => s.tab)
  const setTab = useUiStore(s => s.setTab)
  const summarySeed = useUiStore(s => s.summarySeed)
  const openSummary = useUiStore(s => s.openSummary)

  const activeKey = useSessionStore(s => s.activeKey)
  const sessions = useSessionStore(s => s.sessions)
  const session = activeKey ? sessions[activeKey] ?? null : null
  const start = useSessionStore(s => s.start)
  const startFresh = useSessionStore(s => s.startFresh)
  const exit = useSessionStore(s => s.exit)

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (status === 'ready' && program) fetchAll(program.meso)
  }, [status, program, fetchAll])

  if (status === 'loading') return <Centered>Ladataan ohjelmaa…</Centered>
  if (status === 'invalid' || !program) {
    return (
      <Centered color="#f87171">
        <div style={{ fontWeight: 700, marginBottom: 12 }}>Ohjelman validointi epäonnistui</div>
        <ul style={{ color: '#aaa', lineHeight: 1.6 }}>
          {errors.map((e, i) => <li key={i}>{e}</li>)}
        </ul>
      </Centered>
    )
  }

  const handleTab = (t: Tab) => setTab(t)
  const timerOffset = timer.visible ? '76px' : '0px'

  return (
    <>
      <div className="main-content" style={{ '--mini-top': timerOffset } as React.CSSProperties}>
        <TimerBar timer={timer} />

        {tab === 'treeni' && (
          session ? (
            <WorkoutScreen
              program={program}
              session={session}
              history={history.status === 'success' ? history.data : null}
              timer={timer}
              onBack={exit}
              onSummary={() => setTab('yhteenveto')}
            />
          ) : (
            <StartScreen
              program={program}
              history={history}
              onStart={(w, d) => { start(program, w, d); setTab('treeni') }}
              onStartFresh={(w, d) => { startFresh(program, w, d); setTab('treeni') }}
              onViewResults={(w, d) => openSummary({ week: w, day: d })}
            />
          )
        )}

        {tab === 'yhteenveto' && (
          <SummaryScreen
            program={program}
            session={session}
            bodyweight={bodyweight}
            history={history}
            initialWeek={summarySeed?.week ?? 0}
            onSaved={() => refetchHistory(program.meso)}
          />
        )}

        {tab === 'kehitys' && (
          <Suspense fallback={<Centered>Ladataan kaavioita…</Centered>}>
            <ProgressScreen program={program} bodyweight={bodyweight} epley={epley} body={body} />
          </Suspense>
        )}

        {tab === 'asetukset' && <SettingsScreen />}
      </div>

      <nav className="bottom-tabs">
        <button className={`btab${tab === 'treeni' ? ' active' : ''}`} onClick={() => handleTab('treeni')}>
          <Dumbbell size={22} /> Treeni
        </button>
        <button className={`btab${tab === 'yhteenveto' ? ' active' : ''}`} onClick={() => handleTab('yhteenveto')}>
          <ClipboardList size={22} /> Yhteenveto
        </button>
        <button className={`btab${tab === 'kehitys' ? ' active' : ''}`} onClick={() => handleTab('kehitys')}>
          <TrendingUp size={22} /> Kehitys
        </button>
        <button className={`btab${tab === 'asetukset' ? ' active' : ''}`} onClick={() => handleTab('asetukset')}>
          <Settings size={22} /> Asetukset
        </button>
      </nav>
    </>
  )
}
