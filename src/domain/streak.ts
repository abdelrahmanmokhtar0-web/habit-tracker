import { addDays, eachDay, minDay, weekStartOf, type DayKey } from './day.ts'
import { isPausedOn } from './habit.ts'
import { dayScore, isDayComplete, logOf, ratio, scoredHabits, unitsDone, weekOf } from './progress.ts'
import type { Habit, HabitLog, Logs } from './types.ts'

export interface Streak {
  current: number
  longest: number
}

/** `skip` neither extends a streak nor breaks it. */
type Step = 'hit' | 'miss' | 'skip'

function countRuns(steps: readonly Step[]): Streak {
  let current = 0
  let longest = 0
  for (const step of steps) {
    if (step === 'hit') current++
    else if (step === 'miss') current = 0
    longest = Math.max(longest, current)
  }
  return { current, longest }
}

/** The first day worth looking at: the start, or an earlier day the user went back and logged. */
export function firstDayOf(habit: Habit, log: HabitLog): DayKey {
  let first = habit.startDay
  for (const [day, entry] of log) if (day < first && unitsDone(habit, entry) > 0) first = day
  return first
}

/**
 * Consecutive days, or consecutive weeks for a weekly habit.
 *
 * Today, and this week, never break a streak while there is still time.
 */
export function streakOf(habit: Habit, log: HabitLog, today: DayKey): Streak {
  switch (habit.kind) {
    case 'quit':
      return cleanDays(habit, log, today)
    case 'weekly':
      return weeklyStreak(habit, log, today)
    case 'prayer':
    case 'daily':
      return dailyStreak(habit, log, today)
  }
}

function dailyStreak(habit: Habit, log: HabitLog, today: DayKey): Streak {
  return countRuns(
    eachDay(firstDayOf(habit, log), today).map((day): Step => {
      if (isDayComplete(habit, log.get(day))) return 'hit'
      return day === today || isPausedOn(habit, day) ? 'skip' : 'miss'
    }),
  )
}

/** Rest days are invisible here: a week counts as soon as it has enough days, whichever they are. */
function weeklyStreak(habit: Habit, log: HabitLog, today: DayKey): Streak {
  const steps: Step[] = []
  for (let start = weekStartOf(firstDayOf(habit, log)); start <= today; start = addDays(start, 7)) {
    const end = addDays(start, 6)
    const { met, partial } = weekOf(habit, log, start, today)
    if (met) steps.push('hit')
    else if (end >= today) steps.push('skip')
    else steps.push(partial && end >= habit.startDay ? 'skip' : 'miss')
  }
  return countRuns(steps)
}

export interface CleanDays extends Streak {
  /** Every clean day so far. Starting over never lowers it. */
  total: number
}

/**
 * Clean days of a habit being given up. A day is added once it is over, so the counter,
 * the longest run and the total always agree with each other.
 */
export function cleanDays(habit: Habit, log: HabitLog, today: DayKey): CleanDays {
  const steps = eachDay(habit.startDay, today).map((day): Step => {
    if (log.get(day)?.slip) return 'miss'
    return day === today || isPausedOn(habit, day) ? 'skip' : 'hit'
  })
  return { ...countRuns(steps), total: steps.filter((step) => step === 'hit').length }
}

/** The first day anything is known about, over all the habits. */
export function firstDayOfAll(habits: readonly Habit[], logs: Logs, today: DayKey): DayKey {
  return habits.map((habit) => firstDayOf(habit, logOf(logs, habit))).reduce(minDay, today)
}

/** Consecutive days on which everything that was asked for was done. */
export function fullDayStreak(habits: readonly Habit[], logs: Logs, today: DayKey): Streak {
  const scored = scoredHabits(habits)
  const firstUse = scored.map((habit) => habit.startDay).reduce(minDay, today)
  return countRuns(
    eachDay(firstDayOfAll(scored, logs, today), today).map((day): Step => {
      const value = ratio(dayScore(scored, logs, day))
      if (value === 1) return 'hit'
      if (day === today) return 'skip'
      // Nothing was asked for: either everything was stopped, or it is a gap before the first use.
      return value === null && day >= firstUse ? 'skip' : 'miss'
    }),
  )
}
