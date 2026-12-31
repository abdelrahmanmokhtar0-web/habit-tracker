import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useData, useToday } from '../../data/app.ts'
import { addDays, type DayKey } from '../../domain/day.ts'
import { dayScore, percent } from '../../domain/progress.ts'
import { longDate } from '../../lib/format.ts'
import { Button } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { DayHabits } from '../day/DayHabits.tsx'

interface DaySheetProps {
  open: boolean
  day: DayKey
  onDay: (day: DayKey) => void
  onClose: () => void
}

/** One day of the map, open for changes. */
export function DaySheet({ open, day, onDay, onClose }: DaySheetProps) {
  const { habits, logs } = useData()
  const today = useToday()
  const score = percent(dayScore(habits, logs, day))

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <>
          {longDate(day, today)}{' '}
          <bdi className="ps-1 text-base font-normal text-ink-2">{score === null ? 'مش محسوب عليك' : `${score}%`}</bdi>
        </>
      }
    >
      <DayHabits day={day} />
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button onClick={() => onDay(addDays(day, -1))}>
          <ChevronRight size={20} aria-hidden /> اليوم اللي قبله
        </Button>
        <Button disabled={day >= today} onClick={() => onDay(addDays(day, 1))}>
          اليوم اللي بعده <ChevronLeft size={20} aria-hidden />
        </Button>
      </div>
    </Sheet>
  )
}
