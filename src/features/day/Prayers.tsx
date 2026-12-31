import { Check, Mosque } from 'lucide-react'
import * as m from 'motion/react-m'
import { useMemo } from 'react'
import { actions, useData, useNow, useToday } from '../../data/app.ts'
import type { DayKey } from '../../domain/day.ts'
import { nextPrayer, prayerTimes } from '../../domain/prayer-times.ts'
import { logOf } from '../../domain/progress.ts'
import { streakOf } from '../../domain/streak.ts'
import { PRAYERS, type Habit, type Prayer, type PrayerMark } from '../../domain/types.ts'
import { clockTime, days, PRAYER_NAMES } from '../../lib/format.ts'
import { useHaptics } from '../../lib/haptics.ts'
import { fade, pop } from '../../lib/motion.ts'
import { Fill } from '../../ui/Mark.tsx'
import { say } from '../../ui/Toaster.tsx'

/** The five prayers: the squares of the year map, large enough for a thumb. */
export function Prayers({ habit, day }: { habit: Habit; day: DayKey }) {
  const { settings, logs } = useData()
  const today = useToday()
  const now = useNow()
  const schedule = useMemo(() => prayerTimes(settings.city, day), [settings.city, day])
  const next = day === today ? nextPrayer(schedule, now) : null
  const log = logOf(logs, habit)
  const marks = log.get(day)?.prayers
  const streak = useMemo(() => streakOf(habit, log, today).current, [habit, log, today])

  return (
    <section aria-label={habit.name}>
      <header className="flex items-baseline justify-between pb-2">
        <h2 className="text-base font-semibold">
          {habit.name}{' '}
          {day === today && streak > 1 && (
            <span className="ps-1 text-sm font-normal text-ink-2">{days(streak)} كاملين ورا بعض</span>
          )}
        </h2>
        {settings.mosque && (
          <p className="flex items-center gap-1 text-xs text-ink-3">
            <Mosque size={14} aria-hidden /> في المسجد
          </p>
        )}
      </header>
      <div className="grid grid-cols-5 gap-2">
        {PRAYERS.map((prayer) => (
          <div key={prayer} className="grid gap-1">
            <PrayerButton
              prayer={prayer}
              mark={marks?.[prayer]}
              time={clockTime(schedule[prayer])}
              isNext={prayer === next}
              onPress={() => {
                const name = PRAYER_NAMES[prayer]
                const undo = actions.togglePrayer(habit.id, day, prayer)
                say(marks?.[prayer] ? `اتشال: ${name}` : `اتسجل: ${name}`, undo)
              }}
            />
            {settings.mosque && (
              <MosqueButton
                prayer={prayer}
                on={marks?.[prayer] === 'mosque'}
                onPress={() => {
                  const name = PRAYER_NAMES[prayer]
                  const undo = actions.toggleMosque(habit.id, day, prayer)
                  say(marks?.[prayer] === 'mosque' ? `${name}، من غير المسجد` : `اتسجل: ${name} في المسجد`, undo)
                }}
              />
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

interface PrayerButtonProps {
  prayer: Prayer
  mark: PrayerMark | undefined
  time: string
  isNext: boolean
  onPress: () => void
}

function PrayerButton({ prayer, mark, time, isNext, onPress }: PrayerButtonProps) {
  const on = mark !== undefined
  return (
    <m.button
      ref={useHaptics()}
      type="button"
      aria-pressed={on}
      aria-label={`${PRAYER_NAMES[prayer]} ${time}`}
      onClick={onPress}
      whileTap={{ scale: 0.93 }}
      transition={pop}
      className={`relative flex h-22 flex-col items-center justify-center rounded-control bg-fill ${on ? 'text-on-accent' : 'text-ink'}`}
    >
      <Fill on={on} />
      <span
        aria-hidden
        className={`relative mb-1 grid size-5 place-items-center rounded-[6px] border-2 ${on ? 'border-transparent' : 'border-edge'}`}
      >
        <m.span
          initial={false}
          animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0.4 }}
          transition={{ ...pop, opacity: fade }}
          className="absolute"
        >
          <Check size={20} strokeWidth={3} />
        </m.span>
      </span>
      <span className="relative text-base leading-5 font-medium">{PRAYER_NAMES[prayer]}</span>
      <span
        className={`relative text-sm tabular-nums ${isNext ? 'font-semibold' : on ? '' : 'text-ink-2'} ${isNext && !on ? 'underline decoration-2 underline-offset-4' : ''}`}
      >
        {time}
      </span>
    </m.button>
  )
}

function MosqueButton({ prayer, on, onPress }: { prayer: Prayer; on: boolean; onPress: () => void }) {
  return (
    <m.button
      ref={useHaptics()}
      type="button"
      aria-pressed={on}
      aria-label={`${PRAYER_NAMES[prayer]} في المسجد`}
      onClick={onPress}
      whileTap={{ scale: 0.93 }}
      transition={pop}
      className={`relative grid h-11 place-items-center rounded-control bg-fill ${on ? 'text-on-accent' : 'text-ink-3'}`}
    >
      <Fill on={on} />
      <Mosque size={20} aria-hidden className="relative" />
    </m.button>
  )
}
