import { useState } from 'react'
import { useSettingsStore } from '../../state/settingsStore'
import { useLogStore } from '../../state/logStore'
import { SyncText } from '../summary/SummaryScreen'

const TIMER_MIN = 30
const TIMER_MAX = 300
const TIMER_STEP = 15

function formatDuration(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function SettingsScreen() {
  const { bodyweight, timerDuration, setBodyweight, setTimerDuration } = useSettingsStore()
  const connected = useLogStore(s => s.connection != null)
  const busy = useLogStore(s => s.busy)
  const sync = useLogStore(s => s.sync)
  const [input, setInput] = useState(bodyweight != null ? String(bodyweight) : '')
  const [savedMsg, setSavedMsg] = useState(false)

  function handleSave() {
    const kg = parseFloat(input.replace(',', '.'))
    if (!kg || kg < 30 || kg > 250) return
    setBodyweight(kg)
    setSavedMsg(true)
    setTimeout(() => setSavedMsg(false), 2000)
  }

  function changeTimer(delta: number) {
    setTimerDuration(Math.min(TIMER_MAX, Math.max(TIMER_MIN, timerDuration + delta)))
  }

  return (
    <div className="screen">
      <div className="settings-header">
        <div className="screen-title">Asetukset</div>
        <div className="screen-sub">Tallennetaan paikallisesti puhelimelle</div>
      </div>

      <div className="settings-field">
        <label className="settings-label" htmlFor="bw-input">Kehonpaino (kg)</label>
        <input
          id="bw-input" className="settings-input" type="number" inputMode="decimal" placeholder="esim. 85"
          value={input}
          onChange={e => { setInput(e.target.value); setSavedMsg(false) }}
          onKeyDown={e => { if (e.key === 'Enter') handleSave() }}
          min="30" max="250" step="0.5"
        />
      </div>
      <button className="settings-save" onClick={handleSave}>Tallenna</button>
      <div className="settings-saved">{savedMsg ? '✓ Tallennettu!' : ''}</div>
      <div className="settings-info">
        Kehonpaino tarvitaan leuanvetojen Epley-laskentaan (lisäpaino + kehonpaino = kokonaispaino).
        Arvo tallennetaan ainoastaan tähän laitteeseen.
      </div>

      <div className="settings-field" style={{ marginTop: 32 }}>
        <div className="settings-label">Lepoaika</div>
        <div className="timer-dur-row">
          <button className="timer-dur-btn" onClick={() => changeTimer(-TIMER_STEP)} disabled={timerDuration <= TIMER_MIN}>−</button>
          <div className="timer-dur-val">{formatDuration(timerDuration)}</div>
          <button className="timer-dur-btn" onClick={() => changeTimer(TIMER_STEP)} disabled={timerDuration >= TIMER_MAX}>+</button>
        </div>
      </div>
      <div className="settings-info">Lepotauko settien välillä. Muutos astuu voimaan seuraavasta treenistä.</div>

      <div className="settings-field" style={{ marginTop: 32 }}>
        <div className="settings-label">Sheets-arkisto</div>
        <div className="settings-info"><SyncText /></div>
        {connected
          ? <button className="settings-save" onClick={() => void sync()} disabled={busy}>Lähetä nyt</button>
          : <div className="settings-info">Yhdistä avaamalla tällä puhelimella yhteyslinkki, jonka saat Sheetsin valikosta Saliohjelma.</div>}
      </div>
    </div>
  )
}
