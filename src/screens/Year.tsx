import { CalendarSearch, ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useData, useToday } from '../data/app.ts'
import { eachDay, isDayKey, makeDay, minDay, yearOf, type DayKey } from '../domain/day.ts'
import { habitCell, logOf, overallCell, prayersDone, type Cell } from '../domain/progress.ts'
import { firstDayOfAll } from '../domain/streak.ts'
import type { Habit } from '../domain/types.ts'
import { HabitDock, selectedHabit, type Selection } from '../features/habits/HabitDock.tsx'
import { DaySheet } from '../features/year/DaySheet.tsx'
import { YearMap } from '../features/year/YearMap.tsx'
import { daysUnit, fullDaysUnit, passedDaysUnit } from '../lib/format.ts'
import { IconButton } from '../ui/Button.tsx'
import { Num } from '../ui/Number.tsx'
import { say } from '../ui/Toaster.tsx'

interface YearProps {
  selection: Selection
  onSelect: (selection: Selection) => void
}

export function Year({ selection, onSelect }: YearProps) {
  const { settings, habits, logs } = useData()
  const today = useToday()
  const thisYear = yearOf(today)
  const [year, setYear] = useState(thisYear)
  const [day, setDay] = useState(today)
  const [isOpen, setOpen] = useState(false)

  const habit = selectedHabit(habits, selection)
  const cells = useMemo(
    () =>
      eachDay(makeDay(year, 1, 1), makeDay(year, 12, 31)).map((date) =>
        habit ? habitCell(habit, logOf(logs, habit), date, today) : overallCell(habits, logs, date, today),
      ),
    [year, habit, habits, logs, today],
  )
  const total = useMemo(() => {
    if (habit?.kind !== 'prayer') return cells.filter((cell) => cell === 4).length
    let prayers = 0
    for (const [date, entry] of logOf(logs, habit)) if (yearOf(date) === year && date <= today) prayers += prayersDone(entry)
    return prayers
  }, [habit, cells, logs, year, today])

  // One year before the first record, for whoever starts in January and remembers December.
  const firstYear = yearOf(minDay(settings.firstDay, firstDayOfAll(habits, logs, today))) - 1

  const open = (picked: DayKey) => {
    if (picked > today) return say('الأيام الجاية مقفولة لحد ما ييجي وقتها')
    setDay(picked)
    setYear(yearOf(picked))
    setOpen(true)
  }

  return (
    <div className="grid gap-4 px-5 pb-16">
      <header className="flex items-center justify-between">
        <div className="-ms-3 flex items-center">
          <IconButton label="السنة اللي قبلها" disabled={year <= firstYear} onClick={() => setYear(year - 1)}>
            <ChevronRight size={24} />
          </IconButton>
          <h1 className="min-w-14 text-center text-lg font-semibold tabular-nums">{year}</h1>
          <IconButton label="السنة اللي بعدها" disabled={year >= thisYear} onClick={() => setYear(year + 1)}>
            <ChevronLeft size={24} />
          </IconButton>
        </div>
        <p className="flex items-baseline gap-2">
          <Num value={total} className="text-xl font-semibold" />
          <span className="text-sm text-ink-2">{totalLabel(habit, total)}</span>
        </p>
      </header>

      <YearMap year={year} cells={cells} today={today} onPick={open} />

      <div className="flex items-center justify-between">
        <Legend habit={habit} />
        <label className="relative flex min-h-11 items-center gap-2 text-sm font-medium">
          <CalendarSearch size={20} aria-hidden /> روح ليوم
          <input
            type="date"
            aria-label="روح ليوم"
            max={today}
            value={day}
            onChange={(event) => isDayKey(event.target.value) && open(event.target.value)}
            className="absolute inset-0 size-full opacity-0"
          />
        </label>
      </div>

      <HabitDock selection={selection} onSelect={onSelect} />
      <DaySheet open={isOpen} day={day} onDay={open} onClose={() => setOpen(false)} />
    </div>
  )
}

function totalLabel(habit: Habit | null, total: number): string {
  if (habit?.kind === 'prayer') return 'صلاة'
  if (habit?.kind === 'quit') return passedDaysUnit(total)
  return habit ? daysUnit(total) : fullDaysUnit(total)
}

function Legend({ habit }: { habit: Habit | null }) {
  const swatch = (cell: Cell) => (
    <span key={cell} className="size-3.5 rounded-cell" style={{ background: `var(--level-${cell})` }} />
  )
  if (!habit || habit.kind === 'prayer') {
    return (
      <p className="flex items-center gap-1 text-xs text-ink-3">
        <span className="pe-1">أقل</span>
        {([0, 1, 2, 3, 4] as const).map(swatch)}
        <span className="ps-1">أكتر</span>
      </p>
    )
  }
  return (
    <p className="flex items-center gap-1.5 text-xs text-ink-3">
      {swatch(4)} {habit.kind === 'quit' ? 'يوم عدّى' : 'اتسجل'}
      {habit.kind === 'quit' && (
        <>
          <span className="ms-3 grid size-3.5 place-items-center rounded-cell border-[1.5px] border-ink-3">
            <span className="size-1 rounded-full bg-ink-3" />
          </span>
          بداية جديدة
        </>
      )}
    </p>
  )
}
