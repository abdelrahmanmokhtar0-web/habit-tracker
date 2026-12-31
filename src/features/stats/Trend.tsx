import * as m from 'motion/react-m'
import { useState } from 'react'
import { useToday } from '../../data/app.ts'
import type { Period } from '../../domain/adherence.ts'
import { dateOf, monthOf } from '../../domain/day.ts'
import { percent, type Tally } from '../../domain/progress.ts'
import { monthName, periodName } from '../../lib/format.ts'
import { glide } from '../../lib/motion.ts'
import { Num } from '../../ui/Number.tsx'

interface TrendProps {
  title: string
  /** Oldest first. The last one is the current week or month. */
  periods: readonly Period[]
  tally: (period: Period) => Tally
}

/** Adherence over the last weeks or months. Tapping a bar reads it out in the heading. */
export function Trend({ title, periods, tally }: TrendProps) {
  const today = useToday()
  const [picked, setPicked] = useState(periods.length - 1)
  const tallies = periods.map(tally)
  const selected = tallies[picked]!
  const value = percent(selected)

  return (
    <section aria-label={title}>
      <header className="flex items-end justify-between">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-sm text-ink-2">
            {periodName(periods[picked]!, today)}
            {value !== null && ` · ${selected.done} من ${selected.expected}`}
          </p>
        </div>
        {value === null ? (
          <p className="text-sm text-ink-3">مفيش بيانات</p>
        ) : (
          <Num value={value} suffix="%" className="text-xl font-semibold" />
        )}
      </header>
      {/* The outer bars line up with the page margins, which makes room for 44px buttons on a zoomed iPhone too. */}
      <div className="-mx-2.5 mt-3">
        <div className="relative grid auto-cols-fr grid-flow-col">
          {tallies.map((item, i) => {
            const rate = percent(item)
            const isPicked = i === picked
            return (
              <button
                key={periods[i]!.from}
                type="button"
                aria-pressed={isPicked}
                aria-label={`${periodName(periods[i]!, today)}: ${rate === null ? 'مفيش بيانات' : `${rate}%`}`}
                onClick={() => setPicked(i)}
                className="grid h-24 justify-items-center"
              >
                <span aria-hidden className="relative h-full w-6 overflow-hidden">
                  <m.span
                    initial={false}
                    // Slides a full-height bar up from under the baseline, so its corners keep their shape.
                    animate={{ y: `${100 - Math.max(rate ?? 0, rate === null ? 0 : 3)}%`, opacity: isPicked ? 1 : 0.35 }}
                    transition={glide}
                    className={`absolute inset-0 rounded-t-cell ${rate === 0 ? 'bg-edge' : 'bg-accent'}`}
                  />
                </span>
              </button>
            )
          })}
          <span aria-hidden className="absolute inset-x-2.5 -bottom-px h-px bg-line" />
        </div>
        <div aria-hidden className="mt-1.5 grid auto-cols-fr grid-flow-col">
          {periods.map((period, i) => (
            <span
              key={period.from}
              className={`text-center text-xs tabular-nums ${i === picked ? 'font-semibold' : 'text-ink-3'}`}
            >
              {period.unit === 'month' ? monthName(period.from) : `${dateOf(period.from)}/${monthOf(period.from)}`}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
