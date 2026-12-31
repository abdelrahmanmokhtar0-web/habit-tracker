import type { DayKey } from '../domain/day.ts'
import { EMPTY_LOG, type AppData, type Entry, type Habit, type HabitLog, type Settings } from '../domain/types.ts'
import type { HabitDatabase, Rows } from './db.ts'

type Change =
  | { table: 'settings'; value: Settings }
  | { table: 'habits'; value: Habit }
  | { table: 'entries'; value: Entry }

function keyOf({ table, value }: Change): string {
  return table === 'entries' ? `entries ${value.habitId} ${value.day}` : `${table} ${value.id}`
}

/**
 * What the screens show.
 *
 * A tap changes the view at once and is saved right after, in order. When the database
 * reports back (through `useLiveQuery`), records are compared by their `updatedAt` stamp:
 * a change stays on top until a record at least as new has come back.
 */
export class Store {
  onSaveFailed: () => void = () => {}

  readonly #db: HabitDatabase
  readonly #listeners = new Set<() => void>()
  readonly #pending = new Map<string, Change>()
  #rows: Rows | null = null
  #view: AppData | null = null
  #saving: Promise<void> = Promise.resolve()
  #lastStamp = 0

  constructor(db: HabitDatabase) {
    this.#db = db
  }

  subscribe = (listener: () => void) => {
    this.#listeners.add(listener)
    return () => void this.#listeners.delete(listener)
  }

  getView = () => this.#view

  get view(): AppData {
    if (!this.#view) throw new Error('The data is not loaded yet')
    return this.#view
  }

  entry(habitId: string, day: DayKey): Entry | undefined {
    return this.view.logs.get(habitId)?.get(day)
  }

  habit(id: string): Habit | undefined {
    return this.view.habits.find((habit) => habit.id === id)
  }

  /** Always newer than any stamp seen so far, even if the device clock was set back. */
  stamp(): number {
    this.#lastStamp = Math.max(Date.now(), this.#lastStamp + 1)
    return this.#lastStamp
  }

  putSettings(value: Omit<Settings, 'updatedAt'>) {
    this.#put({ table: 'settings', value: { ...value, updatedAt: this.stamp() } })
  }

  putHabit(value: Omit<Habit, 'updatedAt'>) {
    this.#put({ table: 'habits', value: { ...value, updatedAt: this.stamp() } })
  }

  putEntry(value: Omit<Entry, 'updatedAt'>) {
    this.#put({ table: 'entries', value: { ...value, updatedAt: this.stamp() } })
  }

  /** Resolves once everything tapped so far is saved. */
  saved(): Promise<void> {
    return this.#saving
  }

  /** The database has new contents. */
  receive(rows: Rows) {
    this.#rows = rows
    const stamps = new Map<string, number>()
    const note = (change: Change) => {
      stamps.set(keyOf(change), change.value.updatedAt)
      this.#lastStamp = Math.max(this.#lastStamp, change.value.updatedAt)
    }
    note({ table: 'settings', value: rows.settings })
    rows.habits.forEach((value) => note({ table: 'habits', value }))
    rows.entries.forEach((value) => note({ table: 'entries', value }))

    for (const [key, change] of this.#pending) {
      if ((stamps.get(key) ?? -1) >= change.value.updatedAt) this.#pending.delete(key)
    }
    this.#rebuild()
  }

  #put(change: Change) {
    this.#pending.set(keyOf(change), change)
    this.#show(apply(this.view, change))
    this.#saving = this.#saving.then(() => this.#save(change))
  }

  async #save(change: Change) {
    try {
      await this.#write(change)
    } catch {
      try {
        // Safari may drop the connection while the app is in the background. Reopen it once.
        this.#db.close({ disableAutoOpen: false })
        await this.#write(change)
      } catch (error) {
        console.error(error)
        // Do not go on showing something that was not saved.
        const key = keyOf(change)
        if (this.#pending.get(key) === change) this.#pending.delete(key)
        this.#rebuild()
        this.onSaveFailed()
      }
    }
  }

  async #write({ table, value }: Change) {
    await this.#db.transaction('rw', table, (transaction) => {
      const put = this.#db.table(table).put(value)
      // Asks for the commit in the same breath, so a tap survives closing the app right after it.
      transaction.idbtrans.commit()
      return put
    })
  }

  #rebuild() {
    if (!this.#rows) return
    const view = [...this.#pending.values()].reduce(apply, viewOf(this.#rows))
    this.#show(this.#view ? reuse(this.#view, view) : view)
  }

  #show(view: AppData) {
    if (view === this.#view) return
    this.#view = view
    this.#listeners.forEach((listener) => listener())
  }
}

const byOrder = (a: Habit, b: Habit) => a.order - b.order || (a.id < b.id ? -1 : 1)

function viewOf({ settings, habits, entries }: Rows): AppData {
  const logs = new Map<string, Map<DayKey, Entry>>(habits.map((habit) => [habit.id, new Map()]))
  for (const entry of entries) logs.get(entry.habitId)?.set(entry.day, entry)
  return { settings, habits: habits.toSorted(byOrder), logs }
}

function apply(view: AppData, { table, value }: Change): AppData {
  switch (table) {
    case 'settings':
      return { ...view, settings: value }
    case 'habits':
      return { ...view, habits: [...view.habits.filter((habit) => habit.id !== value.id), value].sort(byOrder) }
    case 'entries': {
      const log = new Map(view.logs.get(value.habitId)).set(value.day, value)
      return { ...view, logs: new Map(view.logs).set(value.habitId, log) }
    }
  }
}

/** Keeps the objects that did not change, so the echo of a tap does not redraw anything. */
function reuse(old: AppData, next: AppData): AppData {
  const same = <T extends { updatedAt: number }>(a: T | undefined, b: T) => a?.updatedAt === b.updatedAt

  const settings = same(old.settings, next.settings) ? old.settings : next.settings
  const sameHabits =
    old.habits.length === next.habits.length &&
    next.habits.every((habit, i) => old.habits[i]?.id === habit.id && same(old.habits[i], habit))
  const habits = sameHabits ? old.habits : next.habits

  let sameLogs = old.logs.size === next.logs.size
  const logs = new Map<string, HabitLog>()
  for (const [id, log] of next.logs) {
    const before = old.logs.get(id) ?? EMPTY_LOG
    const unchanged =
      old.logs.has(id) && before.size === log.size && [...log].every(([day, entry]) => same(before.get(day), entry))
    if (!unchanged) sameLogs = false
    logs.set(id, unchanged ? before : log)
  }

  if (settings === old.settings && habits === old.habits && sameLogs) return old
  return { settings, habits, logs: sameLogs ? old.logs : logs }
}
