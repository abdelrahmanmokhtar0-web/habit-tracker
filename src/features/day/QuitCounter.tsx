import { EyeOff, RotateCcw, Undo2 } from 'lucide-react'
import { useMemo } from 'react'
import { actions, useData, useToday } from '../../data/app.ts'
import { logOf } from '../../domain/progress.ts'
import { cleanDays } from '../../domain/streak.ts'
import type { Habit } from '../../domain/types.ts'
import { daysUnit } from '../../lib/format.ts'
import { useHaptics } from '../../lib/haptics.ts'
import { Button, IconButton } from '../../ui/Button.tsx'
import { Num } from '../../ui/Number.tsx'
import { say } from '../../ui/Toaster.tsx'
import { habitIcon } from '../habits/icons.ts'
import { STARTED_OVER } from './HabitRow.tsx'

/** Today's counter of a habit being given up. */
export function QuitCounter({ habit }: { habit: Habit }) {
  const { logs } = useData()
  const today = useToday()
  const log = logOf(logs, habit)
  const { current, longest, total } = useMemo(() => cleanDays(habit, log, today), [habit, log, today])
  const startedOver = Boolean(log.get(today)?.slip)
  const Icon = habitIcon(habit.icon)

  return (
    <section aria-label={habit.name} className="pt-2">
      <header className="flex items-center gap-3">
        <Icon size={24} strokeWidth={1.75} aria-hidden className="shrink-0" />
        <h2 className="min-w-0 flex-1 truncate text-base font-medium">{habit.name}</h2>
        <IconButton
          label="إخفاء من الشاشة"
          className="-me-2.5 text-ink-3"
          onClick={() => say('اتخفت. ترجّعها من الإعدادات', actions.setHidden(habit.id, true))}
        >
          <EyeOff size={20} />
        </IconButton>
      </header>
      <div className="-mt-1 flex items-end justify-between gap-4 ps-9">
        <div>
          <p className="flex items-baseline gap-2">
            <Num value={current} className="text-xl leading-9 font-semibold" />
            <span className="text-base text-ink-2">{daysUnit(current)}</span>
          </p>
          <p className="text-sm text-ink-2">
            أطول فترة {longest} · الإجمالي {total}
          </p>
        </div>
        <Button
          ref={useHaptics()}
          aria-pressed={startedOver}
          className="relative shrink-0"
          onClick={() => {
            const undo = actions.toggleSlip(habit.id, today)
            say(startedOver ? 'العدّ رجع زي ما كان' : STARTED_OVER, undo)
          }}
        >
          {startedOver ? <Undo2 size={18} aria-hidden /> : <RotateCcw size={18} aria-hidden />}
          {startedOver ? 'رجّع العدّ' : 'ابدأ من جديد'}
        </Button>
      </div>
      {startedOver && <p className="ps-9 pt-1 text-sm text-ink-2">بكرة أول يوم في العدّ الجديد.</p>}
    </section>
  )
}
