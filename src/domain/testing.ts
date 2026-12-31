import type { DayKey } from './day.ts'
import { createHabit, type HabitDraft } from './habit.ts'
import { PRAYERS, type Entry, type Habit, type HabitLog, type Prayer, type PrayerMark } from './types.ts'

/** Small builders shared by the tests. */

export function habit(kind: HabitDraft['kind'], startDay: DayKey, changes: Partial<Habit> = {}): Habit {
  const base = createHabit({ kind, name: kind, icon: 'star' }, kind, 0, startDay, 1)
  return { ...base, ...changes }
}

export const log = (entries: Entry[]): HabitLog => new Map(entries.map((entry) => [entry.day, entry]))

export const doneOn = (...days: DayKey[]): HabitLog =>
  log(days.map((day) => ({ habitId: 'x', day, done: true, updatedAt: 1 })))

export const slipOn = (...days: DayKey[]): HabitLog =>
  log(days.map((day) => ({ habitId: 'x', day, slip: true, updatedAt: 1 })))

export function prayed(day: DayKey, prayers: readonly Prayer[] = PRAYERS, mark: PrayerMark = 'done'): Entry {
  return { habitId: 'prayer', day, prayers: Object.fromEntries(prayers.map((p) => [p, mark])), updatedAt: 1 }
}
