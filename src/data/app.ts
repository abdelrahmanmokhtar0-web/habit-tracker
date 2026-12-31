import { useLiveQuery } from 'dexie-react-hooks'
import { useLayoutEffect, useSyncExternalStore } from 'react'
import { logicalDay, type DayKey } from '../domain/day.ts'
import type { AppData } from '../domain/types.ts'
import { Actions } from './actions.ts'
import { openDatabase, readAll } from './db.ts'
import { Store } from './store.ts'

export const db = openDatabase()
export const store = new Store(db)
export const actions = new Actions(store, db)

/** Follows the database. Mounted once, at the root. Returns whether the first read is done. */
export function useDatabase(): boolean {
  const rows = useLiveQuery(() => readAll(db))
  useLayoutEffect(() => {
    if (rows) store.receive(rows)
  }, [rows])
  return useSyncExternalStore(store.subscribe, store.getView) !== null
}

export const useData = (): AppData => useSyncExternalStore(store.subscribe, () => store.view)

/** The clock on the wall. Moves every minute, and as soon as the app comes back to the front. */
const clock = {
  now: new Date(),
  listeners: new Set<() => void>(),
  timer: 0,
  tick() {
    clock.now = new Date()
    clock.listeners.forEach((listener) => listener())
    clearTimeout(clock.timer)
    clock.timer = window.setTimeout(clock.tick, 60_000 - (clock.now.getTime() % 60_000))
  },
  subscribe(listener: () => void) {
    if (clock.listeners.size === 0) {
      document.addEventListener('visibilitychange', clock.tick)
      window.addEventListener('pageshow', clock.tick)
      window.addEventListener('focus', clock.tick)
      clock.timer = window.setTimeout(clock.tick, 60_000 - (Date.now() % 60_000))
    }
    clock.listeners.add(listener)
    return () => {
      clock.listeners.delete(listener)
      if (clock.listeners.size > 0) return
      document.removeEventListener('visibilitychange', clock.tick)
      window.removeEventListener('pageshow', clock.tick)
      window.removeEventListener('focus', clock.tick)
      clearTimeout(clock.timer)
    }
  },
}

export const useNow = (): Date => useSyncExternalStore(clock.subscribe, () => clock.now)

/** The day the user is living, which goes on until the hour they chose. */
export function useToday(): DayKey {
  const { dayEndHour } = useData().settings
  return useSyncExternalStore(clock.subscribe, () => logicalDay(clock.now, dayEndHour))
}
