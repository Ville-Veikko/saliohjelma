import { useState, useRef, useEffect, useCallback } from 'react'

const TIMER_START_KEY = 'saliohjelma_timer_alku'

export interface TimerApi {
  remaining: number
  total: number
  running: boolean
  done: boolean
  visible: boolean
  start: () => void
  skip: () => void
  dismiss: () => void
}

function pingAudio(audioCtx: AudioContext | null) {
  if (!audioCtx) return
  try {
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.connect(gain)
    gain.connect(audioCtx.destination)
    osc.type = 'sine'
    osc.frequency.value = 800
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35)
    osc.start()
    osc.stop(audioCtx.currentTime + 0.35)
  } catch {
    /* ignore */
  }
}

function sendNotification() {
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification('Lepo ohi!', { body: 'Seuraava setti odottaa.' })
    }
  } catch {
    /* ignore */
  }
}

export function useTimer(totalSeconds: number): TimerApi {
  const [remaining, setRemaining] = useState(0)
  const [running, setRunning] = useState(false)
  const [done, setDone] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const endRef = useRef(0)
  const audioCtxRef = useRef<AudioContext | null>(null)

  const tick = useCallback(() => {
    intervalRef.current = setInterval(() => {
      // Lasketaan kellonajasta, jotta aika pitää paikkansa myös näytön sammuttua
      const rem = Math.ceil((endRef.current - Date.now()) / 1000)
      setRemaining(Math.max(0, rem))
      if (rem > 0) return
      if (intervalRef.current) clearInterval(intervalRef.current)
      setRunning(false)
      setDone(true)
      localStorage.removeItem(TIMER_START_KEY)
      pingAudio(audioCtxRef.current)
      sendNotification()
    }, 250)
  }, [])

  // Notifikaatiolupa
  useEffect(() => {
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        void Notification.requestPermission()
      }
    } catch {
      /* ignore */
    }
  }, [])

  // Palauta tila uudelleenlatauksen jälkeen
  useEffect(() => {
    const raw = localStorage.getItem(TIMER_START_KEY)
    if (!raw) return
    try {
      const { startAt, totalSecs } = JSON.parse(raw) as { startAt: number; totalSecs: number }
      const elapsed = (Date.now() - startAt) / 1000
      const rem = Math.ceil(totalSecs - elapsed)
      if (rem <= 0) {
        localStorage.removeItem(TIMER_START_KEY)
        setDone(true)
      } else {
        endRef.current = startAt + totalSecs * 1000
        setRemaining(rem)
        setRunning(true)
        tick()
      }
    } catch {
      localStorage.removeItem(TIMER_START_KEY)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => () => {
    if (intervalRef.current) clearInterval(intervalRef.current)
  }, [])

  const start = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    endRef.current = Date.now() + totalSeconds * 1000
    setRemaining(totalSeconds)
    setRunning(true)
    setDone(false)
    localStorage.setItem(TIMER_START_KEY, JSON.stringify({ startAt: Date.now(), totalSecs: totalSeconds }))
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new Ctor()
      }
      if (audioCtxRef.current.state === 'suspended') void audioCtxRef.current.resume()
    } catch {
      audioCtxRef.current = null
    }
    tick()
  }, [totalSeconds, tick])

  const skip = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    setRunning(false)
    setDone(false)
    setRemaining(0)
    localStorage.removeItem(TIMER_START_KEY)
  }, [])

  const dismiss = useCallback(() => {
    setDone(false)
    localStorage.removeItem(TIMER_START_KEY)
  }, [])

  return { remaining, total: totalSeconds, running, done, visible: running || done, start, skip, dismiss }
}
