import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { ArrowDown, ArrowUp, Eye, EyeOff, Pause, Play, Trash2 } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { actions, useData, useToday } from '../../data/app.ts'
import { isDayKey, weekStartOf } from '../../domain/day.ts'
import { DEFAULT_TARGET, isBuiltIn, isStopped, targetFor } from '../../domain/habit.ts'
import { MAX_NAME_LENGTH, MAX_TARGET, MIN_TARGET, type Habit, type HabitKind } from '../../domain/types.ts'
import { days } from '../../lib/format.ts'
import { Button, IconButton } from '../../ui/Button.tsx'
import { pressable } from '../../ui/Choice.tsx'
import { Confirm } from '../../ui/Confirm.tsx'
import { Stepper } from '../../ui/Stepper.tsx'
import { say } from '../../ui/Toaster.tsx'
import { HABIT_ICONS } from './icons.ts'

const KINDS: { value: HabitKind; name: string; hint: string }[] = [
  { value: 'daily', name: 'كل يوم', hint: 'علامة واحدة في اليوم' },
  { value: 'weekly', name: 'كام يوم في الأسبوع', hint: 'أيام الراحة ما بتكسرش السلسلة' },
  { value: 'quit', name: 'عادة بقلع عنها', hint: 'عدّاد أيام' },
]

const FIELD = 'min-h-12 w-full rounded-control border border-edge bg-transparent px-4 outline-offset-0'

/** Adds a habit, or edits one when it is given. */
export function HabitForm({ habit, onDone }: { habit: Habit | null; onDone: () => void }) {
  const today = useToday()
  const [name, setName] = useState(habit?.name ?? '')
  const [icon, setIcon] = useState(habit?.icon ?? 'star')
  const [kind, setKind] = useState<HabitKind>(habit?.kind ?? 'daily')
  const [target, setTarget] = useState(habit ? targetFor(habit, weekStartOf(today)) : DEFAULT_TARGET)
  const [startDay, setStartDay] = useState(habit?.startDay ?? today)
  const nameId = useId()
  const startId = useId()

  const save = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    if (habit) {
      const undo = actions.editHabit(habit.id, {
        name,
        icon,
        ...(kind === 'weekly' && { target }),
        ...(kind === 'quit' && isDayKey(startDay) && startDay <= today && { startDay }),
      })
      say('التعديل اتحفظ', undo)
    } else {
      say(`${name.trim()} اتضافت`, actions.addHabit({ kind, name, icon, target }))
    }
    onDone()
  }

  return (
    <>
      <form onSubmit={save} className="grid gap-5">
        <div>
          <label htmlFor={nameId} className="block pb-1 text-sm text-ink-2">
            الاسم
          </label>
          <input
            id={nameId}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="off"
            enterKeyHint="done"
            placeholder="مثلًا: قراءة"
            className={`${FIELD} placeholder:text-ink-3`}
          />
        </div>

        {!habit && (
          <RadioGroup
            aria-label="النوع"
            value={kind}
            onValueChange={(value) => setKind(value as HabitKind)}
            className="grid gap-2"
          >
            {KINDS.map((option) => (
              <Radio.Root
                key={option.value}
                value={option.value}
                nativeButton
                render={pressable}
                className="group flex min-h-14 items-center gap-3 rounded-control border border-line px-4 py-2 text-start data-checked:border-ink"
              >
                <span className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-edge group-data-checked:border-ink">
                  <Radio.Indicator className="size-2.5 rounded-full bg-ink" />
                </span>
                <span>
                  <span className="block text-base font-medium">{option.name}</span>
                  <span className="block text-sm text-ink-2">{option.hint}</span>
                </span>
              </Radio.Root>
            ))}
          </RadioGroup>
        )}

        {kind === 'weekly' && (
          <Line label="الهدف في الأسبوع">
            <Stepper label="الهدف في الأسبوع" value={target} min={MIN_TARGET} max={MAX_TARGET} onChange={setTarget}>
              {days(target)}
            </Stepper>
          </Line>
        )}

        {habit?.kind === 'quit' && (
          <div>
            <label htmlFor={startId} className="block pb-1 text-sm text-ink-2">
              بداية العدّ
            </label>
            <input
              id={startId}
              type="date"
              max={today}
              value={startDay}
              onChange={(event) => setStartDay(event.target.value)}
              className={`${FIELD} appearance-none text-start`}
            />
          </div>
        )}

        {kind !== 'prayer' && (
          <RadioGroup
            aria-label="الأيقونة"
            value={icon}
            onValueChange={(value) => setIcon(value as string)}
            className="grid grid-cols-7 justify-items-center gap-y-1"
          >
            {Object.entries(HABIT_ICONS).map(([key, { icon: Icon, name: iconName }]) => (
              <Radio.Root
                key={key}
                value={key}
                aria-label={iconName}
                nativeButton
                render={pressable}
                className="grid size-11 place-items-center rounded-control text-ink-2 data-checked:bg-ink data-checked:text-on-ink"
              >
                <Icon size={22} strokeWidth={1.75} aria-hidden />
              </Radio.Root>
            ))}
          </RadioGroup>
        )}

        <Button type="submit" look="solid" disabled={!name.trim()}>
          {habit ? 'احفظ' : 'ضيف العادة'}
        </Button>
      </form>
      {habit && <Manage habit={habit} onDone={onDone} />}
    </>
  )
}

/** What happens at once, without saving: order, stopping, hiding and deleting. */
function Manage({ habit, onDone }: { habit: Habit; onDone: () => void }) {
  const { habits } = useData()
  const [isDeleting, setDeleting] = useState(false)
  const index = habits.findIndex(({ id }) => id === habit.id)
  const stopped = isStopped(habit)

  const act = (message: string, undo: (() => void) | null) => {
    say(message, undo)
    onDone()
  }

  return (
    <div className="mt-5 grid gap-2 border-t border-line pt-4">
      <Line label="الترتيب">
        <div className="flex rounded-control bg-fill">
          <IconButton label="لفوق" disabled={index <= 0} onClick={() => actions.moveHabit(habit.id, -1)}>
            <ArrowUp size={20} />
          </IconButton>
          <IconButton label="لتحت" disabled={index >= habits.length - 1} onClick={() => actions.moveHabit(habit.id, 1)}>
            <ArrowDown size={20} />
          </IconButton>
        </div>
      </Line>
      <Button
        onClick={() =>
          stopped
            ? act('رجعت تشتغل من النهارده', actions.resumeHabit(habit.id))
            : act('اتوقفت. تاريخها محفوظ', actions.stopHabit(habit.id))
        }
      >
        {stopped ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}
        {stopped ? 'شغّلها تاني' : 'وقّف العادة'}
      </Button>
      {habit.kind === 'quit' && (
        <Button
          onClick={() =>
            act(habit.hidden ? 'رجعت على الشاشة' : 'اتخفت. ترجّعها من هنا', actions.setHidden(habit.id, !habit.hidden))
          }
        >
          {habit.hidden ? <Eye size={18} aria-hidden /> : <EyeOff size={18} aria-hidden />}
          {habit.hidden ? 'اظهرها على الشاشة' : 'اخفيها من الشاشة'}
        </Button>
      )}
      {!isBuiltIn(habit.id) && (
        <>
          <Button look="danger" onClick={() => setDeleting(true)}>
            <Trash2 size={18} aria-hidden /> امسح العادة
          </Button>
          <Confirm
            open={isDeleting}
            onClose={() => setDeleting(false)}
            title={`تمسح «${habit.name}»؟`}
            action="امسح"
            danger
            onConfirm={async () => {
              setDeleting(false)
              const undo = await actions.deleteHabit(habit.id)
              act('العادة اتمسحت', undo && (() => void undo()))
            }}
          >
            هتتمسح بكل تاريخها. لو عايز تفضّي الشاشة بس، وقّفها أحسن.
          </Confirm>
        </>
      )}
    </div>
  )
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4">
      <span className="text-base">{label}</span>
      {children}
    </div>
  )
}
