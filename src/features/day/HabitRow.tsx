import * as m from 'motion/react-m'
import { useMemo, type ReactNode } from 'react'
import { actions, useData, useToday } from '../../data/app.ts'
import { weekStartOf, type DayKey } from '../../domain/day.ts'
import { isNeededOn, logOf, weekOf } from '../../domain/progress.ts'
import { streakOf } from '../../domain/streak.ts'
import type { Habit } from '../../domain/types.ts'
import { days, weeks } from '../../lib/format.ts'
import { useHaptics } from '../../lib/haptics.ts'
import { pop } from '../../lib/motion.ts'
import { CheckSquare } from '../../ui/Mark.tsx'
import { say } from '../../ui/Toaster.tsx'
import { habitIcon } from '../habits/icons.ts'

interface RowProps {
  icon: string
  name: string
  caption: ReactNode
  on: boolean
  /** Colours of the check. The accent, unless the mark is not an achievement. */
  mark?: string
  onPress: () => void
}

/** One habit, one mark. The whole row is the button. */
function Row({ icon, name, caption, on, mark, onPress }: RowProps) {
  const Icon = habitIcon(icon)
  return (
    <m.button
      ref={useHaptics()}
      type="button"
      aria-pressed={on}
      onClick={onPress}
      whileTap={{ scale: 0.98 }}
      transition={pop}
      className="relative flex min-h-16 w-full items-center gap-3 py-2 text-start"
    >
      <Icon size={24} strokeWidth={1.75} aria-hidden className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium">{name}</span>
        <span className="block text-sm text-ink-2">{caption}</span>
      </span>
      <CheckSquare on={on} className={mark} />
    </m.button>
  )
}

export function DailyRow({ habit, day }: { habit: Habit; day: DayKey }) {
  const { logs } = useData()
  const today = useToday()
  const log = logOf(logs, habit)
  const on = Boolean(log.get(day)?.done)
  const { current } = useMemo(() => streakOf(habit, log, today), [habit, log, today])

  return (
    <Row
      icon={habit.icon}
      name={habit.name}
      caption={day === today && current > 1 ? `${days(current)} ورا بعض` : 'مرة كل يوم'}
      on={on}
      onPress={() => say(on ? `اتشال: ${habit.name}` : `اتسجل: ${habit.name}`, actions.toggleDone(habit.id, day))}
    />
  )
}

export function WeeklyRow({ habit, day }: { habit: Habit; day: DayKey }) {
  const { logs } = useData()
  const today = useToday()
  const log = logOf(logs, habit)
  const on = Boolean(log.get(day)?.done)
  const { start, count, target, met } = weekOf(habit, log, day, today)
  const { current } = useMemo(() => streakOf(habit, log, today), [habit, log, today])
  const note =
    day === today && !on && isNeededOn(habit, log, day)
      ? ' · محتاجه النهارده عشان تكمّل'
      : day === today && met && current > 1
        ? ` · ${weeks(current)} ورا بعض`
        : start === weekStartOf(today)
          ? ' الأسبوع ده'
          : ' في الأسبوع'

  return (
    <Row
      icon={habit.icon}
      name={habit.name}
      caption={
        <span className="flex items-center gap-2">
          <WeekProgress count={count} target={target} />
          <span>
            {count} من {target}
            {note}
          </span>
        </span>
      }
      on={on}
      onPress={() => say(on ? `اتشال: ${habit.name}` : `اتسجل: ${habit.name}`, actions.toggleDone(habit.id, day))}
    />
  )
}

function WeekProgress({ count, target }: { count: number; target: number }) {
  return (
    <span aria-hidden className="flex gap-0.5">
      {Array.from({ length: target }, (_, i) => (
        <span key={i} className={`size-2.5 rounded-[3px] ${i < count ? 'bg-accent' : 'bg-line'}`} />
      ))}
    </span>
  )
}

export const STARTED_OVER = 'ولا يهمك. تاريخك كله محفوظ'

/** For a day other than today: whether the counter started over on it. A fact, not a failure. */
export function QuitRow({ habit, day }: { habit: Habit; day: DayKey }) {
  const { logs } = useData()
  const on = Boolean(logOf(logs, habit).get(day)?.slip)
  return (
    <Row
      icon={habit.icon}
      name={habit.name}
      caption={on ? 'العدّ بدأ من جديد في اليوم ده' : 'علّم هنا لو بدأت من جديد في اليوم ده'}
      on={on}
      mark="bg-ink text-on-ink"
      onPress={() => say(on ? 'العدّ رجع زي ما كان' : STARTED_OVER, actions.toggleSlip(habit.id, day))}
    />
  )
}
