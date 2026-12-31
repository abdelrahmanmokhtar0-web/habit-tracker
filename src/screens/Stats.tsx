import { useMemo } from 'react'
import { useData, useToday } from '../data/app.ts'
import { adherence, lastMonths, lastWeeks, overallAdherence, type Period } from '../domain/adherence.ts'
import { logOf } from '../domain/progress.ts'
import { cleanDays, fullDayStreak, streakOf } from '../domain/streak.ts'
import type { Habit } from '../domain/types.ts'
import { HabitDock, selectedHabit, type Selection } from '../features/habits/HabitDock.tsx'
import { Overview } from '../features/stats/Overview.tsx'
import { Trend } from '../features/stats/Trend.tsx'
import { daysUnit, fullDaysUnit, weeksUnit } from '../lib/format.ts'
import { Num } from '../ui/Number.tsx'

interface StatsProps {
  selection: Selection
  onSelect: (selection: Selection) => void
}

export function Stats({ selection, onSelect }: StatsProps) {
  const { habits, logs } = useData()
  const today = useToday()
  const habit = selectedHabit(habits, selection)
  const weeks = useMemo(() => lastWeeks(today, 8), [today])
  const months = useMemo(() => lastMonths(today, 6), [today])

  const streak = habit ? streakOf(habit, logOf(logs, habit), today) : fullDayStreak(habits, logs, today)
  const unit = habit?.kind === 'weekly' ? weeksUnit : daysUnit
  const tally = (period: Period) =>
    habit ? adherence(habit, logOf(logs, habit), period, today) : overallAdherence(habits, logs, period, today)
  const hasData = [...weeks, ...months].some((period) => tally(period).expected > 0)

  return (
    <div className="grid gap-8 px-5 pb-20">
      <header>
        <h1 className="flex min-h-12 items-center text-lg font-semibold">{habit?.name ?? 'المجموع'}</h1>
        <div className="flex items-baseline-last justify-between gap-4">
          <div>
            <Num value={streak.current} className="text-hero font-semibold tracking-tight" />
            <p className="text-base text-ink-2">{streakText(habit, streak.current)}</p>
          </div>
          <dl className="flex gap-6">
            <Figure
              label={habit?.kind === 'quit' ? 'أطول فترة' : 'أطول سلسلة'}
              value={streak.longest}
              unit={unit(streak.longest)}
            />
            {habit?.kind === 'quit' && <Total value={cleanDays(habit, logOf(logs, habit), today).total} />}
          </dl>
        </div>
      </header>

      {hasData ? (
        <>
          <Trend title="الالتزام بالأسبوع" periods={weeks} tally={tally} />
          <Trend title="الالتزام بالشهر" periods={months} tally={tally} />
        </>
      ) : (
        <p className="text-base text-ink-2">نسبة الالتزام بالأسبوع وبالشهر هتظهر هنا أول ما تبدأ تسجّل.</p>
      )}
      {!habit && <Overview onSelect={onSelect} />}

      <HabitDock selection={selection} onSelect={onSelect} />
    </div>
  )
}

/** What the big number counts. */
function streakText(habit: Habit | null, count: number): string {
  if (!habit) return `${fullDaysUnit(count)} ورا بعض`
  switch (habit.kind) {
    case 'prayer':
      return `${daysUnit(count)} بالخمس صلوات، ورا بعض`
    case 'quit':
      return `${daysUnit(count)} من آخر بداية`
    case 'weekly':
      return `${weeksUnit(count)} ورا بعض`
    case 'daily':
      return `${daysUnit(count)} ورا بعض`
  }
}

const Total = ({ value }: { value: number }) => <Figure label="الإجمالي" value={value} unit={daysUnit(value)} />

function Figure({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="flex items-baseline gap-1.5">
        <Num value={value} className="text-xl font-semibold" />
        <span className="text-sm text-ink-2">{unit}</span>
      </dd>
    </div>
  )
}
