import * as m from 'motion/react-m'
import { useData, useToday } from '../../data/app.ts'
import { addDays, dateOf, eachDay, type DayKey } from '../../domain/day.ts'
import { overallCell, type Cell } from '../../domain/progress.ts'
import { relativeDay, shortDate, weekdayLetter } from '../../lib/format.ts'
import { pop } from '../../lib/motion.ts'

/** Today and the six days before it: the latest corner of the year map, one tap away. */
export function WeekStrip({ day, onPick }: { day: DayKey; onPick: (day: DayKey) => void }) {
  const { habits, logs } = useData()
  const today = useToday()

  return (
    <nav aria-label="آخر سبع أيام" className="-mx-1 grid grid-cols-7">
      {eachDay(addDays(today, -6), today).map((date) => {
        const cell = overallCell(habits, logs, date, today)
        const isPicked = date === day
        return (
          <m.button
            key={date}
            type="button"
            aria-label={`${relativeDay(date, today)} ${shortDate(date, today)}`}
            aria-current={isPicked ? 'date' : undefined}
            onClick={() => onPick(date)}
            whileTap={{ scale: 0.9 }}
            transition={pop}
            className="grid min-h-16 place-items-center content-center gap-1.5"
          >
            <span className={`text-xs ${isPicked ? 'font-semibold' : 'text-ink-3'}`}>{weekdayLetter(date)}</span>
            <span
              style={cellColors(cell)}
              className={`grid size-9 place-items-center rounded-check text-sm font-medium tabular-nums transition-colors ${isPicked ? 'outline-2 outline-offset-2 outline-ink' : ''}`}
            >
              {dateOf(date)}
            </span>
          </m.button>
        )
      })}
    </nav>
  )
}

function cellColors(cell: Cell) {
  if (typeof cell === 'string') return { boxShadow: 'inset 0 0 0 1.5px var(--line)', color: 'var(--ink-2)' }
  return { background: `var(--level-${cell})`, color: `var(--on-level-${cell})` }
}
