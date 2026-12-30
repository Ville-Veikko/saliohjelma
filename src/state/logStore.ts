/** Treeniloki ja sen lähetys arkistoon. Treeni poistuu jonosta vasta arkiston kuittauksesta. */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { LogEntry } from '../domain/log'
import { fetchOldEntries, readArchive, readBody, sendEntries, type BodyPointT, type Connection } from '../api/archive'
import { usePlanStore } from './planStore'

interface LogState {
  entries: LogEntry[]
  body: BodyPointT[]
  connection: Connection | null
  importedOld: boolean
  busy: boolean
  error: string | null
  add: (e: LogEntry) => void
  connect: (c: Connection) => Promise<void>
  sync: () => Promise<void>
  importOld: () => Promise<void>
}

const merge = (a: LogEntry[], b: LogEntry[]) => {
  const ids = new Map(a.map(e => [e.id, e]))
  for (const e of b) ids.set(e.id, { ...(ids.get(e.id) ?? e), synced: e.synced || (ids.get(e.id)?.synced ?? false) })
  return [...ids.values()]
}

export const useLogStore = create<LogState>()(
  persist(
    (set, get) => ({
      entries: [],
      body: [],
      connection: null,
      importedOld: false,
      busy: false,
      error: null,

      add: e => {
        set(s => ({ entries: [...s.entries, e] }))
        void get().sync()
      },

      connect: async c => {
        set({ busy: true, error: null })
        try {
          const { entries, plan } = await readArchive(c)
          set(s => ({ connection: c, entries: merge(s.entries, entries) }))
          usePlanStore.getState().restore(plan)
        } catch (e) {
          set({ error: (e as Error).message })
          return
        } finally {
          set({ busy: false })
        }
        await get().sync()
      },

      sync: async () => {
        const { connection, busy } = get()
        if (!connection || busy) return
        set({ busy: true, error: null })
        try {
          const pending = get().entries.filter(e => !e.synced)
          const saved = new Set(await sendEntries(connection, pending, usePlanStore.getState().plan))
          set(s => ({ entries: s.entries.map(e => (saved.has(e.id) ? { ...e, synced: true } : e)) }))
          set({ body: await readBody(connection) })
        } catch (e) {
          set({ error: (e as Error).message })
        } finally {
          set({ busy: false })
        }
        // Lähetyksen aikana valmistunut treeni lähtee heti perään
        if (!get().error && get().entries.some(e => !e.synced)) void get().sync()
      },

      importOld: async () => {
        if (get().importedOld) return
        try {
          const old = await fetchOldEntries()
          if (old.length) set(s => ({ entries: merge(s.entries, old), importedOld: true }))
          void get().sync()
        } catch {
          /* yritetään uudelleen seuraavalla avauksella */
        }
      },
    }),
    {
      name: 'saliohjelma:loki:v3',
      partialize: s => ({ entries: s.entries, body: s.body, connection: s.connection, importedOld: s.importedOld }),
    },
  ),
)
