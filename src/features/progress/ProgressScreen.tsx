import { useEffect, useRef, useState } from 'react'
import { Chart, ensureChartRegistered, gaussianSmooth } from '../../lib/chart'
import type { Program } from '../../domain/types'
import { mainLifts } from '../../domain/selectors'
import type { AsyncData } from '../../lib/async'
import type { BodyPoint } from '../../api/sheets'
import type { EpleyResponseT } from '../../api/sheetsContract'
import {
  buildLiftHistory,
  type HistoryJson,
  type LiftPoint,
  type WorkoutHistoryJson,
} from '../../api/liftHistory'

const LINE = '#a855f7'
const LINE_DIM = '#7c3aed44'
const MESO_COLORS = ['#60a5fa', '#34d399', '#fbbf24', '#f87171', '#38bdf8', '#a78bfa', '#4ade80', '#fb923c', '#e879f9', '#2dd4bf', '#facc15', '#f472b6', '#818cf8', '#a855f7']
const YEAR_COLORS: Record<string, string> = { '2024': '#1d9e75', '2025': '#3266ad', '2026': '#d4537e' }
const FI_MONTHS = ['tammikuu', 'helmikuu', 'maaliskuu', 'huhtikuu', 'toukokuu', 'kesäkuu', 'heinäkuu', 'elokuu', 'syyskuu', 'lokakuu', 'marraskuu', 'joulukuu']

interface Props {
  program: Program
  bodyweight: number | null
  epley: AsyncData<EpleyResponseT>
  body: AsyncData<BodyPoint[]>
}

function useStaticHistory() {
  const [workoutHistory, setWO] = useState<WorkoutHistoryJson | null>(null)
  const [historyJson, setHist] = useState<HistoryJson | null>(null)
  useEffect(() => {
    const base = import.meta.env.BASE_URL
    fetch(`${base}workout-history.json`).then(r => r.json()).then(setWO).catch(() => {})
    fetch(`${base}history.json`).then(r => r.json()).then(setHist).catch(() => {})
  }, [])
  return { workoutHistory, historyJson }
}

function EpleyChart({ points }: { points: LiftPoint[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!ref.current || !points.length) return
    ensureChartRegistered()
    const labels: string[] = []
    let lastMeso = ''
    const mesoOrder: string[] = []
    points.forEach(p => {
      labels.push(p.meso !== lastMeso ? p.meso : '')
      if (p.meso !== lastMeso) { lastMeso = p.meso; if (!mesoOrder.includes(p.meso)) mesoOrder.push(p.meso) }
    })
    const data = points.map(p => p.epley1rm)
    const smooth = gaussianSmooth(data, 6)
    const colors = points.map(p => MESO_COLORS[mesoOrder.indexOf(p.meso) % MESO_COLORS.length]!)
    const chart = new Chart(ref.current, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'pisteet', data, showLine: false, pointRadius: 3, pointHoverRadius: 6, pointBackgroundColor: colors, fill: false },
          { label: 'EMA', data: smooth, borderColor: LINE, backgroundColor: LINE_DIM, borderWidth: 2, pointRadius: 0, tension: 0.3, spanGaps: true, fill: true },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            filter: i => i.datasetIndex === 0,
            callbacks: {
              label: ctx => `${ctx.parsed.y} kg — ${points[ctx.dataIndex]?.detail ?? ''}`,
              title: items => {
                const p = points[items[0]?.dataIndex ?? 0]
                return p ? `${p.meso} ${p.weekLabel}` : ''
              },
            },
          },
        },
        scales: {
          x: { ticks: { color: '#aaa', font: { size: 9 }, maxRotation: 45, autoSkip: false, callback: (_v, i) => labels[i] ?? '' }, grid: { color: '#2a2a2a' } },
          y: { ticks: { color: '#aaa', font: { size: 11 } }, grid: { color: '#2a2a2a' } },
        },
      },
    })
    return () => chart.destroy()
  }, [points])
  if (!points.length) return <div className="ep-chart-wrap ep-loading">Ei dataa</div>
  return <div className="ep-chart-wrap"><canvas ref={ref} /></div>
}

function BodyChart({ data, field, unit }: { data: BodyPoint[]; field: 'paino' | 'rasva' | 'lihas'; unit: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const years = data.map(d => String(d.pvm).split('-')[0] ?? '')
  const uniqueYears = [...new Set(years.filter(Boolean))]
  useEffect(() => {
    if (!ref.current || !data.length) return
    ensureChartRegistered()
    const labels = data.map(d => d.pvm)
    const points = data.map(d => d[field])
    const smooth = gaussianSmooth(points, 5)
    const chart = new Chart(ref.current, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: field, data: points, showLine: false, pointRadius: 3, pointHoverRadius: 6, pointBackgroundColor: points.map((p, i) => (p != null ? YEAR_COLORS[years[i]!] ?? LINE : 'transparent')), fill: false },
          { label: 'EMA', data: smooth, borderColor: LINE, backgroundColor: LINE_DIM, borderWidth: 2, pointRadius: 0, tension: 0.3, spanGaps: true, fill: true },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            filter: i => i.datasetIndex === 0,
            callbacks: {
              label: ctx => `${ctx.parsed.y} ${unit}`,
              title: items => {
                const pvm = labels[items[0]?.dataIndex ?? 0]
                if (!pvm) return ''
                const parts = String(pvm).split('-')
                return `${FI_MONTHS[parseInt(parts[1] ?? '1', 10) - 1] ?? ''} ${parts[0] ?? ''}`
              },
            },
          },
        },
        scales: {
          x: { ticks: { color: '#aaa', font: { size: 9 }, maxRotation: 0, autoSkip: false, callback: (_v, i) => (i === 0 || years[i] !== years[i - 1] ? years[i] : '') }, grid: { color: '#2a2a2a' } },
          y: { ticks: { color: '#aaa', font: { size: 11 } }, grid: { color: '#2a2a2a' } },
        },
      },
    })
    return () => chart.destroy()
  }, [data, field, unit, years])
  if (!data.length) return <div className="ep-chart-wrap ep-keho-chart ep-loading">Ei dataa</div>
  return (
    <>
      <div className="ep-chart-wrap ep-keho-chart"><canvas ref={ref} /></div>
      <div className="ep-year-legend">
        {uniqueYears.map(y => <span key={y} className="ep-year-badge" style={{ background: YEAR_COLORS[y] ?? LINE }}>{y}</span>)}
      </div>
    </>
  )
}

export default function ProgressScreen({ program, bodyweight, epley, body }: Props) {
  const [tab, setTab] = useState<'taulukko' | 'graafi' | 'keho'>('taulukko')
  const lifts = mainLifts(program)
  const [selectedLift, setSelectedLift] = useState(lifts[0] ?? 'Penkki')
  const { workoutHistory, historyJson } = useStaticHistory()

  const sheetsEpley = epley.status === 'success' ? epley.data : null
  const liftMap = buildLiftHistory(program, bodyweight, { workoutHistory, historyJson, sheetsEpley })
  const series = liftMap.get(selectedLift.toLowerCase())

  return (
    <div className="screen">
      <div className="screen-title">Voimakehitys</div>
      <div className="ep-tabs">
        {(['taulukko', 'graafi', 'keho'] as const).map(t => (
          <button key={t} className={`ep-tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>
            {t === 'taulukko' ? 'Taulukko' : t === 'graafi' ? 'Graafi' : 'Keho'}
          </button>
        ))}
      </div>

      {tab === 'taulukko' && lifts.map(lift => {
        const s = liftMap.get(lift.toLowerCase())
        const byMeso = new Map<string, number>()
        for (const p of s?.points ?? []) byMeso.set(p.meso, Math.max(byMeso.get(p.meso) ?? 0, p.epley1rm))
        const rows = [...byMeso.entries()]
        const maxEver = Math.max(0, ...rows.map(([, e]) => e))
        return (
          <div key={lift}>
            <div className="section-label">{lift}</div>
            <div className="ep-table">
              <div className="ep-hdr"><span>Meso</span><span>1RM arvio</span></div>
              {rows.length === 0 && <div className="ep-row"><span className="ep-dim">Ei dataa</span><span /></div>}
              {rows.map(([meso, e], i) => (
                <div key={i} className={`ep-row${e === maxEver ? ' ep-best-row' : ''}`}>
                  <span className="ep-meso">{meso}</span>
                  <span className={e === maxEver ? 'ep-best' : ''}>{e} kg</span>
                </div>
              ))}
            </div>
          </div>
        )
      })}

      {tab === 'graafi' && (
        <>
          <div className="ep-lift-btns">
            {lifts.map(lift => (
              <button key={lift} className={`ep-lift-btn${selectedLift === lift ? ' active' : ''}`} onClick={() => setSelectedLift(lift)}>
                {lift}
              </button>
            ))}
          </div>
          <EpleyChart points={series?.points ?? []} />
        </>
      )}

      {tab === 'keho' && (
        body.status === 'loading' ? <div className="hist-empty">Ladataan kehon dataa…</div>
        : body.status === 'error' ? <div className="hist-empty">Datan lataus epäonnistui</div>
        : (
          <>
            {([['paino', 'Paino', 'kg'], ['rasva', 'Rasvaprosentti', '%'], ['lihas', 'Lihasmassa', 'kg']] as const).map(([field, label, unit]) => (
              <div key={field}>
                <div className="section-label">{label} ({unit})</div>
                <BodyChart data={body.status === 'success' ? body.data : []} field={field} unit={unit} />
              </div>
            ))}
          </>
        )
      )}
    </div>
  )
}
