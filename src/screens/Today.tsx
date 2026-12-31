import { useEffect, useState } from 'react'
import { useToday } from '../data/app.ts'
import type { DayKey } from '../domain/day.ts'
import { DayHabits } from '../features/day/DayHabits.tsx'
import { DayScore } from '../features/day/DayScore.tsx'
import { Notices } from '../features/day/Notices.tsx'
import { WeekStrip } from '../features/day/WeekStrip.tsx'
import { longDate, relativeDay, shortDate, weekdayName } from '../lib/format.ts'
import { Button } from '../ui/Button.tsx'

/** `update` switches to a new version of the app, once there is one. */
export function Today({ update }: { update: (() => void) | null }) {
  const today = useToday()
  const [picked, setPicked] = useState<DayKey | null>(null)
  const day = picked ?? today

  // A new day has begun: show it, whatever was open before.
  useEffect(() => setPicked(null), [today])

  const title = relativeDay(day, today)
  return (
    <div className="grid gap-5 px-5">
      <Notices update={update} />
      <div>
        <header className="flex min-h-12 items-center justify-between gap-2">
          <h1 className="text-lg font-semibold">
            {title}{' '}
            <span className="ps-1 text-base font-normal text-ink-2">
              {title === weekdayName(day) ? shortDate(day, today) : longDate(day, today)}
            </span>
          </h1>
          {day !== today && (
            <Button className="min-h-11 text-sm" onClick={() => setPicked(null)}>
              النهارده
            </Button>
          )}
        </header>
        <WeekStrip day={day} onPick={setPicked} />
      </div>
      <DayScore day={day} />
      <DayHabits day={day} withCounter />
    </div>
  )
}
