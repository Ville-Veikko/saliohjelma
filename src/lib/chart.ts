/**
 * Chart.js-rekisteröinti + jaettu gaussianSmooth. Tuodaan dynaamisesti
 * (ProgressScreen lazy-loaded) jotta treeninäkymän precache pysyy kevyenä.
 */
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js'

let registered = false
export function ensureChartRegistered(): void {
  if (registered) return
  Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend, Filler)
  registered = true
}

export { Chart }

/** Gaussinen kernel-tasoitus: symmetrinen painotettu keskiarvo, ei EMA-viivettä. */
export function gaussianSmooth(points: (number | null)[], sigma: number): (number | null)[] {
  const n = points.length
  const result: (number | null)[] = new Array(n).fill(null)
  const valid: { v: number; i: number }[] = []
  for (let i = 0; i < n; i++) {
    const p = points[i]
    if (p != null) valid.push({ v: p, i })
  }
  if (!valid.length) return result
  for (let i = 0; i < n; i++) {
    let wSum = 0
    let wTotal = 0
    for (const { v, i: j } of valid) {
      const w = Math.exp(-((i - j) ** 2) / (2 * sigma * sigma))
      wSum += v * w
      wTotal += w
    }
    if (wTotal > 1e-6) result[i] = Math.round((wSum / wTotal) * 10) / 10
  }
  return result
}
