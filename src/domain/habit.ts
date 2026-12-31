import { addDays, weekStartOf, type DayKey } from './day.ts'
import {
  MAX_NAME_LENGTH,
  MAX_TARGET,
  MIN_TARGET,
  type Habit,
  type HabitKind,
  type Pause,
  type TargetChange,
} from './types.ts'

export const DEFAULT_TARGET = 4

const BUILT_IN = [
  { id: 'prayer', kind: 'prayer', name: 'الصلاة', icon: 'mosque' },
  { id: 'gym', kind: 'weekly', name: 'الجيم', icon: 'dumbbell' },
  { id: 'creatine', kind: 'daily', name: 'الكرياتين', icon: 'pill' },
  { id: 'quit', kind: 'quit', name: 'التحدي الخاص', icon: 'flag' },
] as const satisfies readonly { id: string; kind: HabitKind; name: string; icon: string }[]

/** The four habits the app ships with can be stopped or hidden, but not deleted. */
export const isBuiltIn = (id: string) => BUILT_IN.some((habit) => habit.id === id)

export interface HabitDraft {
  kind: HabitKind
  name: string
  icon: string
  target?: number
}

export function createHabit(draft: HabitDraft, id: string, order: number, today: DayKey, now: number): Habit {
  return {
    id,
    kind: draft.kind,
    name: cleanName(draft.name),
    icon: draft.icon,
    order,
    startDay: today,
    targets:
      draft.kind === 'weekly' ? [{ from: weekStartOf(today), days: clampTarget(draft.target ?? DEFAULT_TARGET) }] : [],
    pauses: [],
    hidden: false,
    updatedAt: now,
  }
}

export function defaultHabits(today: DayKey, now: number): Habit[] {
  return BUILT_IN.map(({ id, ...draft }, order) => createHabit(draft, id, order, today, now))
}

export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH)
}

export function clampTarget(days: number): number {
  return Math.min(MAX_TARGET, Math.max(MIN_TARGET, Math.round(days)))
}

export function isPausedOn(habit: Habit, day: DayKey): boolean {
  return habit.pauses.some(({ from, to }) => from <= day && (to === null || day <= to))
}

/** Stopped until further notice. */
export function isStopped(habit: Habit): boolean {
  return habit.pauses.some((pause) => pause.to === null)
}

/** The habit asks something of this day. */
export function isTrackedOn(habit: Habit, day: DayKey): boolean {
  return day >= habit.startDay && !isPausedOn(habit, day)
}

export function stopHabit(habit: Habit, today: DayKey): Habit {
  if (isStopped(habit)) return habit
  return { ...habit, pauses: [...habit.pauses, { from: today, to: null }] }
}

export function resumeHabit(habit: Habit, today: DayKey): Habit {
  const yesterday = addDays(today, -1)
  const pauses = habit.pauses.flatMap((pause): Pause[] => {
    if (pause.to !== null) return [pause]
    // Stopped and resumed on the same day: nothing was skipped.
    return pause.from <= yesterday ? [{ from: pause.from, to: yesterday }] : []
  })
  return { ...habit, pauses }
}

/** The weekly target in force during the week that starts on `weekStart`. */
export function targetFor(habit: Habit, weekStart: DayKey): number {
  let current = habit.targets[0]?.days ?? DEFAULT_TARGET
  for (const change of habit.targets) if (change.from <= weekStart) current = change.days
  return current
}

/** Applies from the current week on; the weeks before keep the target they were lived with. */
export function setTarget(habit: Habit, days: number, today: DayKey): Habit {
  const from = weekStartOf(today)
  const kept = habit.targets.filter((change) => change.from < from)
  const next: TargetChange = { from, days: clampTarget(days) }
  if (kept.at(-1)?.days === next.days) return { ...habit, targets: kept }
  return { ...habit, targets: [...kept, next] }
}
