import { useData } from '../../data/app.ts'
import { isStopped } from '../../domain/habit.ts'
import type { Habit } from '../../domain/types.ts'
import { Chips } from '../../ui/Choice.tsx'
import { habitIcon } from './icons.ts'

/** `all` or the id of a habit. */
export type Selection = string

/** The selected habit, or null for everything together, also when it was hidden or deleted meanwhile. */
export function selectedHabit(habits: readonly Habit[], selection: Selection): Habit | null {
  return habits.find((habit) => habit.id === selection && !habit.hidden) ?? null
}

interface HabitDockProps {
  selection: Selection
  onSelect: (selection: Selection) => void
}

/** Picks what the year and the statistics show. Sits right above the tabs, under the thumb. */
export function HabitDock({ selection, onSelect }: HabitDockProps) {
  const { habits } = useData()
  const shown = habits.filter((habit) => !habit.hidden).sort((a, b) => Number(isStopped(a)) - Number(isStopped(b)))
  return (
    <div className="fixed inset-x-0 bottom-[calc(var(--safe-bottom)+var(--tab-bar))] z-10 mx-auto max-w-app bg-bg">
      <Chips
        label="العادة"
        value={selectedHabit(habits, selection)?.id ?? 'all'}
        onChange={onSelect}
        options={[
          { value: 'all', label: 'المجموع' },
          ...shown.map((habit) => {
            const Icon = habitIcon(habit.icon)
            return {
              value: habit.id,
              label: (
                <>
                  <Icon size={18} aria-hidden /> {habit.name}
                </>
              ),
            }
          }),
        ]}
      />
    </div>
  )
}
