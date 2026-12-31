import { addDays, addMonths, eachDay, maxDay, minDay, monthStartOf, weekStartOf, type DayKey } from './day.ts'
import { isPausedOn } from './habit.ts'
import { add, dayScore, dayTally, NOTHING, weekOf, type Tally } from './progress.ts'
import type { Habit, HabitLog, Logs } from './types.ts'

export interface Period {
  unit: 'week' | 'month'
  from: DayKey
  to: DayKey
}

export function weekPeriod(day: DayKey): Period {
  const from = weekStartOf(day)
  return { unit: 'week', from, to: addDays(from, 6) }
}

export function monthPeriod(day: DayKey): Period {
  const from = monthStartOf(day)
  return { unit: 'month', from, to: addDays(addMonths(from, 1), -1) }
}

/** The last `count` weeks, oldest first, ending with the week of `today`. */
export const lastWeeks = (today: DayKey, count: number): Period[] =>
  Array.from({ length: count }, (_, i) => weekPeriod(addDays(today, (i - count + 1) * 7)))

/** The last `count` months, oldest first, ending with the month of `today`. */
export const lastMonths = (today: DayKey, count: number): Period[] =>
  Array.from({ length: count }, (_, i) => monthPeriod(addMonths(today, i - count + 1)))

/** What is still open today is not held against the user before the day is over. */
const settle = (tally: Tally, day: DayKey, today: DayKey): Tally =>
  day === today ? { done: tally.done, expected: tally.done } : tally

/** How well one habit was kept during a period, up to today. */
export function adherence(habit: Habit, log: HabitLog, period: Period, today: DayKey): Tally {
  switch (habit.kind) {
    case 'weekly':
      return weeklyAdherence(habit, log, period, today)
    case 'quit':
      return cleanAdherence(habit, log, period, today)
    case 'prayer':
    case 'daily':
      return eachDay(period.from, minDay(period.to, today))
        .map((day) => settle(dayTally(habit, log, day), day, today))
        .reduce(add, NOTHING)
  }
}

export function overallAdherence(habits: readonly Habit[], logs: Logs, period: Period, today: DayKey): Tally {
  return eachDay(period.from, minDay(period.to, today))
    .map((day) => settle(dayScore(habits, logs, day), day, today))
    .reduce(add, NOTHING)
}

function cleanAdherence(habit: Habit, log: HabitLog, { from, to }: Period, today: DayKey): Tally {
  return eachDay(maxDay(from, habit.startDay), minDay(to, today))
    .map((day): Tally => {
      if (log.get(day)?.slip) return { done: 0, expected: 1 }
      return day === today || isPausedOn(habit, day) ? NOTHING : { done: 1, expected: 1 }
    })
    .reduce(add, NOTHING)
}

/**
 * Days done out of the weekly target. Extra days do not make up for another week, and a month
 * is made of the weeks that have most of their days in it.
 */
function weeklyAdherence(habit: Habit, log: HabitLog, { unit, from, to }: Period, today: DayKey): Tally {
  let sum = NOTHING
  for (let start = weekStartOf(from); start <= minDay(to, today); start = addDays(start, 7)) {
    const middle = addDays(start, 3)
    if (middle < from || middle > to) continue
    const { count, target, met, partial } = weekOf(habit, log, start, today)
    const done = Math.min(count, target)
    // This week reads as progress towards its target ("2 of 4"). Inside a month, what is
    // still open this week is not held against the user.
    const isOpen = unit === 'month' && addDays(start, 6) >= today
    sum = add(sum, { done, expected: met || !(partial || isOpen) ? target : done })
  }
  return sum
}
