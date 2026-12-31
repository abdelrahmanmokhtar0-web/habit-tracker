import { Dexie, type Table } from 'dexie'
import { logicalDay, type DayKey } from '../domain/day.ts'
import { defaultHabits } from '../domain/habit.ts'
import type { Entry, Habit, Settings } from '../domain/types.ts'

export const DEFAULT_DAY_END_HOUR = 4

export type HabitDatabase = Dexie & {
  settings: Table<Settings, string>
  habits: Table<Habit, string>
  entries: Table<Entry, [string, DayKey]>
}

export function openDatabase(name = 'habit-tracker'): HabitDatabase {
  const db = new Dexie(name) as HabitDatabase
  db.version(1).stores({
    settings: 'id',
    habits: 'id',
    entries: '[habitId+day]',
  })
  return db
}

export interface Rows {
  settings: Settings
  habits: Habit[]
  entries: Entry[]
}

export function readAll(db: HabitDatabase): Promise<Rows | undefined> {
  return db.transaction('r', db.settings, db.habits, db.entries, async () => {
    const [settings, habits, entries] = await Promise.all([
      db.settings.get('app'),
      db.habits.toArray(),
      db.entries.toArray(),
    ])
    return settings && { settings, habits, entries }
  })
}

/** On the very first launch, creates the settings and the four habits. */
export function ensureSeeded(db: HabitDatabase, now: Date): Promise<void> {
  return db.transaction('rw', db.settings, db.habits, async () => {
    if (await db.settings.get('app')) return
    const today = logicalDay(now, DEFAULT_DAY_END_HOUR)
    const stamp = now.getTime()
    await db.settings.add({
      id: 'app',
      city: 'cairo',
      theme: 'system',
      dayEndHour: DEFAULT_DAY_END_HOUR,
      mosque: true,
      haptics: true,
      firstDay: today,
      firstUseAt: stamp,
      lastBackupAt: null,
      backupSnoozedUntil: null,
      installHintDismissed: false,
      updatedAt: stamp,
    })
    await db.habits.bulkAdd(defaultHabits(today, stamp))
  })
}
