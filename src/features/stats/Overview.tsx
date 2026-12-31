import { useData, useToday } from '../../data/app.ts'
import { adherence, monthPeriod, weekPeriod } from '../../domain/adherence.ts'
import { isStopped } from '../../domain/habit.ts'
import { logOf, percent } from '../../domain/progress.ts'
import { streakOf } from '../../domain/streak.ts'
import type { Habit } from '../../domain/types.ts'
import { daysUnit, weeksUnit } from '../../lib/format.ts'
import { habitIcon } from '../habits/icons.ts'

/** Every habit in one table. Tapping a row opens the habit. */
export function Overview({ onSelect }: { onSelect: (id: string) => void }) {
  const { habits, logs } = useData()
  const today = useToday()
  const rate = (habit: Habit, period: typeof weekPeriod) => {
    const value = percent(adherence(habit, logOf(logs, habit), period(today), today))
    return value === null ? <span className="text-ink-3">–</span> : `${value}%`
  }

  return (
    <table className="w-full text-start text-sm">
      <caption className="pb-1 text-start text-base font-semibold">كل عادة لوحدها</caption>
      <thead>
        <tr className="border-b border-line text-xs text-ink-3 *:py-2 *:text-start *:font-normal">
          <th scope="col">العادة</th>
          <th scope="col">السلسلة</th>
          <th scope="col">الأطول</th>
          <th scope="col">الأسبوع</th>
          <th scope="col">الشهر</th>
        </tr>
      </thead>
      <tbody>
        {habits
          .filter((habit) => !habit.hidden)
          .map((habit) => {
            const Icon = habitIcon(habit.icon)
            const { current, longest } = streakOf(habit, logOf(logs, habit), today)
            const unit = habit.kind === 'weekly' ? weeksUnit : daysUnit
            return (
              // The whole row reacts to a finger. The button in it is for VoiceOver and the keyboard.
              <tr key={habit.id} onClick={() => onSelect(habit.id)} className="border-b border-line tabular-nums active:bg-fill">
                <th scope="row" className="max-w-0 text-start font-medium" style={{ width: '34%' }}>
                  <button type="button" className="flex min-h-13 w-full items-center gap-2 text-start">
                    <Icon size={18} aria-hidden className="shrink-0" />
                    <span className="min-w-0">
                      <span className="block truncate">{habit.name}</span>
                      {isStopped(habit) && <span className="block text-xs font-normal text-ink-3">موقوفة</span>}
                    </span>
                  </button>
                </th>
                <td>
                  <b className="font-semibold">{current}</b> <span className="text-xs text-ink-2">{unit(current)}</span>
                </td>
                <td>
                  <b className="font-semibold">{longest}</b> <span className="text-xs text-ink-2">{unit(longest)}</span>
                </td>
                <td>{rate(habit, weekPeriod)}</td>
                <td>{rate(habit, monthPeriod)}</td>
              </tr>
            )
          })}
      </tbody>
    </table>
  )
}
