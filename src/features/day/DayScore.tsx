import { useEffect, useRef, useState } from 'react'
import { useData, useToday } from '../../data/app.ts'
import type { DayKey } from '../../domain/day.ts'
import { dayScore, percent } from '../../domain/progress.ts'
import { Num } from '../../ui/Number.tsx'
import { Burst } from './Burst.tsx'
import { remainingText } from './remaining.ts'

/** The day already celebrated, so taking a mark back and putting it again stays quiet. */
let celebratedDay: DayKey | null = null

/** True once, when a tap completes today. Looking back at a complete day is not an occasion. */
function useCelebration(day: DayKey, isComplete: boolean): boolean {
  const today = useToday()
  const before = useRef({ day, isComplete })
  const [celebrating, setCelebrating] = useState(false)

  useEffect(() => {
    const justCompleted = before.current.day === day && !before.current.isComplete && isComplete
    before.current = { day, isComplete }
    if (!isComplete || day !== today) setCelebrating(false)
    else if (justCompleted && celebratedDay !== day) {
      celebratedDay = day
      setCelebrating(true)
    }
  }, [day, today, isComplete])

  return celebrating
}

export function DayScore({ day }: { day: DayKey }) {
  const { habits, logs } = useData()
  const today = useToday()
  const score = dayScore(habits, logs, day)
  const value = percent(score)
  const isComplete = value === 100
  const celebrating = useCelebration(day, isComplete)

  return (
    // The digits bring their own room to roll in, above and below.
    <div className="-my-3 flex items-center gap-4">
      <p dir="ltr" className="relative flex items-baseline" aria-label={`نسبة إنجاز اليوم ${value ?? 0}%`}>
        <Num value={value ?? 0} className="text-hero font-semibold tracking-tight" />
        <span aria-hidden className="ps-1 text-xl font-semibold">
          %
        </span>
        {celebrating && <Burst />}
      </p>
      <p className="text-base text-balance text-ink-2" aria-live="polite">
        {value === null
          ? day === today
            ? 'مفيش حاجة مطلوبة النهارده.'
            : 'اليوم ده مش محسوب عليك. لو سجّلت فيه حاجة هتتحسب.'
          : isComplete
            ? day === today
              ? 'يوم كامل. تسلم إيدك.'
              : 'يوم كامل.'
            : remainingText(habits, logs, day)}
      </p>
    </div>
  )
}
