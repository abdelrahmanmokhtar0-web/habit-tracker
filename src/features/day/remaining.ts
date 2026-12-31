import type { DayKey } from '../../domain/day.ts'
import { dayTally, isNeededOn, logOf, scoredHabits } from '../../domain/progress.ts'
import { PRAYERS, type Habit, type Logs } from '../../domain/types.ts'
import { list, PRAYER_NAMES } from '../../lib/format.ts'

/** What is left of a day, by name. */
function namesLeft(habits: readonly Habit[], logs: Logs, day: DayKey): string[] {
  return scoredHabits(habits).flatMap((habit) => {
    const log = logOf(logs, habit)
    const { done, expected } = dayTally(habit, log, day)
    if (done === expected) return []
    if (habit.kind === 'prayer') {
      return PRAYERS.filter((prayer) => !log.get(day)?.prayers?.[prayer]).map((prayer) => PRAYER_NAMES[prayer])
    }
    return habit.kind === 'weekly' && !isNeededOn(habit, log, day) ? [] : [habit.name]
  })
}

export function remainingText(habits: readonly Habit[], logs: Logs, day: DayKey): string {
  const names = namesLeft(habits, logs, day)
  return names.length <= 3 ? `فاضل ${list(names)}` : `فاضل ${names.length} حاجات`
}
