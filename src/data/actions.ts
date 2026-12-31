import type { Backup } from '../domain/backup.ts'
import { addDays, logicalDay, type DayKey } from '../domain/day.ts'
import {
  cleanName,
  createHabit,
  isBuiltIn,
  resumeHabit,
  setTarget,
  stopHabit,
  type HabitDraft,
} from '../domain/habit.ts'
import { dayWithEarlyFajr } from '../domain/prayer-times.ts'
import type { Entry, Habit, Prayer, PrayerMark, Settings } from '../domain/types.ts'
import type { HabitDatabase, Rows } from './db.ts'
import type { Store } from './store.ts'

export type Undo = () => void

type Marks = Pick<Entry, 'done' | 'prayers' | 'slip'>

export type HabitChanges = Partial<Pick<Habit, 'name' | 'icon' | 'startDay'>> & { target?: number }

/** Everything the user can do. Whatever can be taken back returns a function that does so. */
export class Actions {
  readonly #store: Store
  readonly #db: HabitDatabase
  readonly #now: () => Date

  constructor(store: Store, db: HabitDatabase, now: () => Date = () => new Date()) {
    this.#store = store
    this.#db = db
    this.#now = now
  }

  togglePrayer(habitId: string, day: DayKey, prayer: Prayer): Undo | null {
    return this.#markPrayer(habitId, day, prayer, (mark) => (mark ? undefined : 'done'))
  }

  /** One tap marks the prayer as prayed, in the mosque. A second tap only takes the mosque back. */
  toggleMosque(habitId: string, day: DayKey, prayer: Prayer): Undo | null {
    return this.#markPrayer(habitId, day, prayer, (mark) => (mark === 'mosque' ? 'done' : 'mosque'))
  }

  toggleDone(habitId: string, day: DayKey): Undo | null {
    return this.#edit(habitId, day, ({ done, ...rest }) => (done ? rest : { ...rest, done: true }))
  }

  /** Starts the counter of a habit being given up over again, on this day. */
  toggleSlip(habitId: string, day: DayKey): Undo | null {
    return this.#edit(habitId, day, ({ slip, ...rest }) => (slip ? rest : { ...rest, slip: true }))
  }

  addHabit(draft: HabitDraft): Undo {
    const { habits } = this.#store.view
    const order = Math.max(-1, ...habits.map((habit) => habit.order)) + 1
    const id = crypto.randomUUID()
    this.#store.putHabit(createHabit(draft, id, order, this.#today(), 0))
    return () => void this.deleteHabit(id)
  }

  editHabit(id: string, changes: HabitChanges): Undo | null {
    return this.#change(id, (habit) => {
      const { target, ...rest } = changes
      const next = { ...habit, ...rest, name: cleanName(rest.name ?? '') || habit.name }
      return target === undefined ? next : setTarget(next, target, this.#today())
    })
  }

  stopHabit(id: string): Undo | null {
    return this.#change(id, (habit) => stopHabit(habit, this.#today()))
  }

  resumeHabit(id: string): Undo | null {
    return this.#change(id, (habit) => resumeHabit(habit, this.#today()))
  }

  setHidden(id: string, hidden: boolean): Undo | null {
    return this.#change(id, (habit) => ({ ...habit, hidden }))
  }

  /** Swaps the habit with its neighbour. */
  moveHabit(id: string, step: -1 | 1): void {
    const ids = this.#store.view.habits.map((habit) => habit.id)
    const from = ids.indexOf(id)
    const to = from + step
    if (from < 0 || to < 0 || to >= ids.length) return
    ids.splice(to, 0, ...ids.splice(from, 1))
    ids.forEach((habitId, order) => {
      const habit = this.#store.habit(habitId)
      if (habit && habit.order !== order) this.#store.putHabit({ ...habit, order })
    })
  }

  /** Only for habits the user added. Removes the habit with its history. */
  async deleteHabit(id: string): Promise<(() => Promise<void>) | null> {
    const habit = this.#store.habit(id)
    if (!habit || isBuiltIn(id)) return null
    await this.#store.saved()
    const entries = await this.#db.entries.where('[habitId+day]').between([id, ''], [id, '\uffff']).toArray()
    await this.#db.transaction('rw', this.#db.habits, this.#db.entries, async () => {
      await this.#db.habits.delete(id)
      await this.#db.entries.bulkDelete(entries.map((entry) => [entry.habitId, entry.day]))
    })
    return () =>
      this.#db.transaction('rw', this.#db.habits, this.#db.entries, async () => {
        await this.#db.habits.put(habit)
        await this.#db.entries.bulkPut(entries)
      })
  }

  editSettings(changes: Partial<Omit<Settings, 'id' | 'updatedAt'>>): Undo {
    const before = this.#store.view.settings
    this.#store.putSettings({ ...before, ...changes })
    return () => {
      const undone = Object.fromEntries(
        Object.keys(changes).map((key) => [key, before[key as keyof Settings]]),
      ) as Partial<Settings>
      this.#store.putSettings({ ...this.#store.view.settings, ...undone })
    }
  }

  /** Replaces everything with the contents of a backup, in one step that either works or changes nothing. */
  async restore(backup: Backup): Promise<() => Promise<void>> {
    await this.#store.saved()
    const { settings, habits, logs } = this.#store.view
    const before: Rows = {
      settings,
      habits: [...habits],
      entries: [...logs.values()].flatMap((log) => [...log.values()]),
    }
    await this.#replaceAll({
      settings: { ...settings, ...backup.settings, lastBackupAt: backup.exportedAt, backupSnoozedUntil: null },
      habits: backup.habits,
      entries: backup.entries,
    })
    return () => this.#replaceAll(before)
  }

  async #replaceAll({ settings, habits, entries }: Rows) {
    const updatedAt = this.#store.stamp()
    const { settings: settingsTable, habits: habitsTable, entries: entriesTable } = this.#db
    await this.#db.transaction('rw', settingsTable, habitsTable, entriesTable, async () => {
      await Promise.all([habitsTable.clear(), entriesTable.clear()])
      await settingsTable.put({ ...settings, updatedAt })
      await habitsTable.bulkAdd(habits.map((habit) => ({ ...habit, updatedAt })))
      await entriesTable.bulkAdd(entries.map((entry) => ({ ...entry, updatedAt })))
    })
  }

  #today(): DayKey {
    return logicalDay(this.#now(), this.#store.view.settings.dayEndHour)
  }

  /** The future is locked, except for a Fajr that is due before the day ends. */
  #isOpen(day: DayKey, prayer?: Prayer): boolean {
    const today = this.#today()
    if (day <= today) return true
    const { city, dayEndHour } = this.#store.view.settings
    return prayer === 'fajr' && day === addDays(today, 1) && day === dayWithEarlyFajr(city, this.#now(), dayEndHour)
  }

  #markPrayer(
    habitId: string,
    day: DayKey,
    prayer: Prayer,
    next: (mark: PrayerMark | undefined) => PrayerMark | undefined,
  ): Undo | null {
    return this.#edit(
      habitId,
      day,
      ({ prayers = {}, ...marks }) => {
        const { [prayer]: mark, ...others } = prayers
        const changed = next(mark)
        return { ...marks, prayers: changed ? { ...others, [prayer]: changed } : others }
      },
      prayer,
    )
  }

  #edit(habitId: string, day: DayKey, change: (marks: Marks) => Marks, prayer?: Prayer): Undo | null {
    if (!this.#isOpen(day, prayer)) return null
    const { done, prayers, slip } = this.#store.entry(habitId, day) ?? {}
    const before: Marks = { ...(done && { done }), ...(prayers && { prayers }), ...(slip && { slip }) }
    this.#store.putEntry({ habitId, day, ...change(before) })
    return () => this.#store.putEntry({ habitId, day, ...before })
  }

  #change(id: string, change: (habit: Habit) => Habit): Undo | null {
    const before = this.#store.habit(id)
    if (!before) return null
    this.#store.putHabit(change(before))
    return () => this.#store.putHabit(before)
  }
}
