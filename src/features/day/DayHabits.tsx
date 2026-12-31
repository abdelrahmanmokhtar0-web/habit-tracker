import { useData, useToday } from '../../data/app.ts'
import type { DayKey } from '../../domain/day.ts'
import { isPausedOn } from '../../domain/habit.ts'
import { unitsDone, logOf } from '../../domain/progress.ts'
import type { Habit, Logs } from '../../domain/types.ts'
import { DailyRow, QuitRow, WeeklyRow } from './HabitRow.tsx'
import { Prayers } from './Prayers.tsx'
import { QuitCounter } from './QuitCounter.tsx'

/** A habit shows on every day it can be logged on. While stopped, only where it was logged. */
export function isShownOn(habit: Habit, logs: Logs, day: DayKey): boolean {
  if (habit.hidden) return false
  const entry = logOf(logs, habit).get(day)
  if (isPausedOn(habit, day)) return unitsDone(habit, entry) > 0 || Boolean(entry?.slip)
  return habit.kind !== 'quit' || day >= habit.startDay
}

/** Everything that can be logged on one day. The same on the Today screen and in the year map. */
export function DayHabits({ day, withCounter = false }: { day: DayKey; withCounter?: boolean }) {
  const { habits, logs } = useData()
  const today = useToday()
  const shown = habits.filter((habit) => isShownOn(habit, logs, day))
  const prayers = shown.filter((habit) => habit.kind === 'prayer')
  const others = shown.filter((habit) => habit.kind !== 'prayer')

  return (
    <div className="grid gap-4">
      {prayers.map((habit) => (
        <Prayers key={habit.id} habit={habit} day={day} />
      ))}
      <div className="divide-y divide-line">
        {others.map((habit) => {
          switch (habit.kind) {
            case 'weekly':
              return <WeeklyRow key={habit.id} habit={habit} day={day} />
            case 'quit':
              return withCounter && day === today ? (
                <QuitCounter key={habit.id} habit={habit} />
              ) : (
                <QuitRow key={habit.id} habit={habit} day={day} />
              )
            default:
              return <DailyRow key={habit.id} habit={habit} day={day} />
          }
        })}
      </div>
    </div>
  )
}
