import { addDays, daysBetween, LAST_DAY, minDay, weekStartOf, type DayKey } from './day.ts'
import { isPausedOn, isTrackedOn, targetFor } from './habit.ts'
import { EMPTY_LOG, PRAYERS, type Entry, type Habit, type HabitLog, type Logs } from './types.ts'

/** How much was done out of how much was asked for. `expected: 0` means nothing was asked. */
export interface Tally {
  done: number
  expected: number
}

export const NOTHING: Tally = { done: 0, expected: 0 }

export const ratio = ({ done, expected }: Tally): number | null => (expected === 0 ? null : done / expected)

/** Rounded for display, but 100% is only ever shown when everything is done. */
export function percent(tally: Tally): number | null {
  const value = ratio(tally)
  if (value === null) return null
  return value >= 1 ? 100 : Math.min(99, Math.round(value * 100))
}

export const add = (a: Tally, b: Tally): Tally => ({ done: a.done + b.done, expected: a.expected + b.expected })

export function prayersDone(entry: Entry | undefined): number {
  return PRAYERS.filter((prayer) => entry?.prayers?.[prayer]).length
}

/** Marks a full day of this habit consists of. */
export const unitsPerDay = (habit: Habit) => (habit.kind === 'prayer' ? PRAYERS.length : 1)

/** Marks made on this day. A habit being given up has no marks to make. */
export function unitsDone(habit: Habit, entry: Entry | undefined): number {
  switch (habit.kind) {
    case 'prayer':
      return prayersDone(entry)
    case 'daily':
    case 'weekly':
      return entry?.done ? 1 : 0
    case 'quit':
      return 0
  }
}

export function isDayComplete(habit: Habit, entry: Entry | undefined): boolean {
  return unitsDone(habit, entry) === unitsPerDay(habit)
}

export interface Week {
  start: DayKey
  target: number
  /** Days done so far, up to and including `today`. */
  count: number
  met: boolean
  /** The habit started or was stopped during this week, so falling short is not held against it. */
  partial: boolean
}

export function weekOf(habit: Habit, log: HabitLog, day: DayKey, today: DayKey): Week {
  const start = weekStartOf(day)
  let count = 0
  let partial = false
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i)
    if (date <= today && log.get(date)?.done) count++
    if (!isTrackedOn(habit, date)) partial = true
  }
  const target = targetFor(habit, start)
  return { start, target, count, met: count >= target, partial }
}

/**
 * Whether a weekly habit needs this very day: every day left in the week, this one
 * included, is needed to reach the target. Rest days with room to spare are never asked for,
 * and once the target is out of reach the remaining days are not asked for either.
 */
export function isNeededOn(habit: Habit, log: HabitLog, day: DayKey): boolean {
  if (habit.kind !== 'weekly') return false
  const { start, target, count, partial } = weekOf(habit, log, day, addDays(day, -1))
  const daysLeft = 7 - daysBetween(start, day)
  return !partial && target - count === daysLeft
}

/**
 * What one habit asked of one day. Days before the habit started, and days it was stopped,
 * only count when the user chose to log something on them.
 */
export function dayTally(habit: Habit, log: HabitLog, day: DayKey): Tally {
  const done = unitsDone(habit, log.get(day))
  switch (habit.kind) {
    case 'quit':
      return NOTHING
    case 'weekly':
      return done || isNeededOn(habit, log, day) ? { done, expected: 1 } : NOTHING
    case 'prayer':
    case 'daily':
      return done || isTrackedOn(habit, day) ? { done, expected: unitsPerDay(habit) } : NOTHING
  }
}

export const logOf = (logs: Logs, habit: Habit): HabitLog => logs.get(habit.id) ?? EMPTY_LOG

/** Habits that make up a day's score. One that is being given up never lowers a day. */
export const scoredHabits = (habits: readonly Habit[]) =>
  habits.filter((habit) => !habit.hidden && habit.kind !== 'quit')

/**
 * Everything asked of one day, over all habits.
 *
 * A day from before the first use asks for nothing. Once the user goes back and logs
 * something on it, it is measured like a normal day, against the habits the app started with.
 */
export function dayScore(habits: readonly Habit[], logs: Logs, day: DayKey): Tally {
  const scored = scoredHabits(habits)
  const firstUse = scored.map((habit) => habit.startDay).reduce(minDay, LAST_DAY)
  const reopened = day < firstUse && scored.some((habit) => unitsDone(habit, logOf(logs, habit).get(day)) > 0)
  return scored
    .map((habit): Tally => {
      const log = logOf(logs, habit)
      return reopened && habit.startDay === firstUse && habit.kind !== 'weekly'
        ? { done: unitsDone(habit, log.get(day)), expected: unitsPerDay(habit) }
        : dayTally(habit, log, day)
    })
    .reduce(add, NOTHING)
}

/** How a day looks on the year map. */
export type Cell = 0 | 1 | 2 | 3 | 4 | 'untracked' | 'future' | 'slip'

function levelOf(tally: Tally): Cell {
  const value = ratio(tally)
  if (value === null) return 'untracked'
  if (value >= 1) return 4
  if (value >= 2 / 3) return 3
  if (value >= 1 / 3) return 2
  return value > 0 ? 1 : 0
}

export function habitCell(habit: Habit, log: HabitLog, day: DayKey, today: DayKey): Cell {
  if (day > today) return 'future'
  const entry = log.get(day)
  switch (habit.kind) {
    case 'prayer':
      return levelOf(dayTally(habit, log, day))
    case 'daily':
    case 'weekly':
      return entry?.done ? 4 : isTrackedOn(habit, day) ? 0 : 'untracked'
    case 'quit':
      if (day < habit.startDay || (isPausedOn(habit, day) && !entry?.slip)) return 'untracked'
      if (entry?.slip) return 'slip'
      return day < today ? 4 : 0
  }
}

export function overallCell(habits: readonly Habit[], logs: Logs, day: DayKey, today: DayKey): Cell {
  return day > today ? 'future' : levelOf(dayScore(habits, logs, day))
}
