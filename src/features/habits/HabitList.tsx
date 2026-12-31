import { ChevronLeft, Plus } from 'lucide-react'
import * as m from 'motion/react-m'
import { useState } from 'react'
import { actions, useData, useToday } from '../../data/app.ts'
import { weekStartOf } from '../../domain/day.ts'
import { isStopped, targetFor } from '../../domain/habit.ts'
import type { Habit } from '../../domain/types.ts'
import { days } from '../../lib/format.ts'
import { pop } from '../../lib/motion.ts'
import { Button } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { say } from '../../ui/Toaster.tsx'
import { HabitForm } from './HabitForm.tsx'
import { habitIcon } from './icons.ts'

export function HabitList() {
  const { habits } = useData()
  const today = useToday()
  const [isOpen, setOpen] = useState(false)
  /** The habit being edited, or null for a new one. */
  const [editing, setEditing] = useState<string | null>(null)
  // Counts openings, so every sheet starts from a fresh form.
  const [visit, setVisit] = useState(0)

  const open = (id: string | null) => {
    setEditing(id)
    setVisit(visit + 1)
    setOpen(true)
  }
  const habit = habits.find(({ id }) => id === editing) ?? null

  return (
    <>
      <ul className="divide-y divide-line">
        {habits.map((item) =>
          item.hidden ? (
            // Nothing here says which habit it is.
            <li key={item.id} className="flex min-h-14 items-center justify-between gap-3">
              <span className="text-base text-ink-2">عادة مخفية</span>
              <Button className="min-h-11 text-sm" onClick={() => say('رجعت على الشاشة', actions.setHidden(item.id, false))}>
                اظهرها
              </Button>
            </li>
          ) : (
            <li key={item.id}>
              <HabitButton habit={item} caption={caption(item, today)} onClick={() => open(item.id)} />
            </li>
          ),
        )}
      </ul>
      <Button className="mt-3 w-full" onClick={() => open(null)}>
        <Plus size={20} aria-hidden /> ضيف عادة
      </Button>
      <Sheet open={isOpen} onClose={() => setOpen(false)} title={editing ? 'تعديل العادة' : 'عادة جديدة'}>
        {(habit || !editing) && <HabitForm key={visit} habit={habit} onDone={() => setOpen(false)} />}
      </Sheet>
    </>
  )
}

function HabitButton({ habit, caption, onClick }: { habit: Habit; caption: string; onClick: () => void }) {
  const Icon = habitIcon(habit.icon)
  return (
    <m.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.98 }}
      transition={pop}
      className="flex min-h-16 w-full items-center gap-3 py-2 text-start"
    >
      <Icon size={24} strokeWidth={1.75} aria-hidden className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium">{habit.name}</span>
        <span className="block text-sm text-ink-2">{caption}</span>
      </span>
      <ChevronLeft size={20} aria-hidden className="shrink-0 text-ink-3" />
    </m.button>
  )
}

function caption(habit: Habit, today: string): string {
  if (isStopped(habit)) return 'موقوفة'
  switch (habit.kind) {
    case 'prayer':
      return 'خمس صلوات كل يوم'
    case 'daily':
      return 'مرة كل يوم'
    case 'weekly':
      return `${days(targetFor(habit, weekStartOf(today)))} في الأسبوع`
    case 'quit':
      return 'عدّاد أيام'
  }
}
