import { isDayKey } from './day.ts'
import {
  CITY_IDS,
  MAX_DAY_END_HOUR,
  MAX_NAME_LENGTH,
  MAX_TARGET,
  MIN_TARGET,
  PRAYERS,
  THEMES,
  type Entry,
  type Habit,
  type HabitKind,
  type Pause,
  type Prayer,
  type PrayerMark,
  type Settings,
  type TargetChange,
} from './types.ts'

const APP = 'habit-tracker'
export const BACKUP_VERSION = 1
export const BACKUP_INTERVAL_DAYS = 30

const DAY_MS = 86_400_000

/** What a backup carries over. The rest of the settings belong to the device. */
export type BackupSettings = Pick<
  Settings,
  'city' | 'theme' | 'dayEndHour' | 'mosque' | 'haptics' | 'firstDay' | 'firstUseAt'
>

export interface Backup {
  app: typeof APP
  version: number
  exportedAt: number
  settings: BackupSettings
  habits: Habit[]
  entries: Entry[]
}

export function isBlank(entry: Entry): boolean {
  return !entry.done && !entry.slip && !PRAYERS.some((prayer) => entry.prayers?.[prayer])
}

export function createBackup(
  settings: Settings,
  habits: readonly Habit[],
  entries: readonly Entry[],
  now: number,
): Backup {
  const { city, theme, dayEndHour, mosque, haptics, firstDay, firstUseAt } = settings
  return {
    app: APP,
    version: BACKUP_VERSION,
    exportedAt: now,
    settings: { city, theme, dayEndHour, mosque, haptics, firstDay, firstUseAt },
    habits: [...habits],
    entries: entries.filter((entry) => !isBlank(entry)),
  }
}

export const serializeBackup = (backup: Backup) => JSON.stringify(backup, null, 1)

export type BackupProblem =
  /** Not a backup of this app. */
  | 'unknown-file'
  /** Written by a newer version of the app. */
  | 'newer-version'
  /** Ours, but something in it is missing or makes no sense. */
  | 'damaged'

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; problem: BackupProblem }

/** Reads a backup file. It is taken as a whole or not at all, so nothing is lost silently. */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, problem: 'unknown-file' }
  }
  if (!isRecord(raw) || raw.app !== APP || typeof raw.version !== 'number') {
    return { ok: false, problem: 'unknown-file' }
  }
  if (raw.version > BACKUP_VERSION) return { ok: false, problem: 'newer-version' }
  try {
    return { ok: true, backup: readBackup(raw) }
  } catch (error) {
    if (error instanceof Damaged) return { ok: false, problem: 'damaged' }
    throw error
  }
}

export function isBackupDue(settings: Settings, hasEntries: boolean, now: number): boolean {
  if (!hasEntries) return false
  if (settings.backupSnoozedUntil !== null && now < settings.backupSnoozedUntil) return false
  return now - (settings.lastBackupAt ?? settings.firstUseAt) >= BACKUP_INTERVAL_DAYS * DAY_MS
}

class Damaged extends Error {}

type Raw = Record<string, unknown>

const isRecord = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value)

function check<T>(value: unknown, test: (value: unknown) => value is T): T {
  if (!test(value)) throw new Damaged()
  return value
}

const record = (value: unknown) => check(value, isRecord)
const list = (value: unknown) => check(value, Array.isArray) as unknown[]
const day = (value: unknown) => check(value, isDayKey)
const flag = (value: unknown) => check(value, (v): v is boolean => typeof v === 'boolean')
const text = (value: unknown, max: number) =>
  check(value, (v): v is string => typeof v === 'string' && v.trim() !== '' && v.length <= max)
const whole = (value: unknown, min: number, max: number) =>
  check(value, (v): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max)
const time = (value: unknown) => whole(value, 0, Number.MAX_SAFE_INTEGER)
const oneOf = <T extends string>(value: unknown, options: readonly T[]) =>
  check(value, (v): v is T => options.includes(v as T))

const KINDS: readonly HabitKind[] = ['prayer', 'daily', 'weekly', 'quit']
const MARKS: readonly PrayerMark[] = ['done', 'mosque']

function readBackup(raw: Raw): Backup {
  const habits = list(raw.habits).map(readHabit)
  const ids = new Set(habits.map((habit) => habit.id))
  if (habits.length === 0 || ids.size !== habits.length) throw new Damaged()
  if (habits.filter((habit) => habit.kind === 'prayer').length > 1) throw new Damaged()

  const entries = list(raw.entries).map((value) => readEntry(value, ids))
  const keys = new Set(entries.map((entry) => `${entry.habitId} ${entry.day}`))
  if (keys.size !== entries.length) throw new Damaged()

  const settings = record(raw.settings)
  return {
    app: APP,
    version: BACKUP_VERSION,
    exportedAt: time(raw.exportedAt),
    settings: {
      city: oneOf(settings.city, CITY_IDS),
      theme: oneOf(settings.theme, THEMES),
      dayEndHour: whole(settings.dayEndHour, 0, MAX_DAY_END_HOUR),
      mosque: flag(settings.mosque),
      haptics: flag(settings.haptics),
      firstDay: day(settings.firstDay),
      firstUseAt: time(settings.firstUseAt),
    },
    habits,
    entries,
  }
}

function readHabit(value: unknown): Habit {
  const raw = record(value)
  const kind = oneOf(raw.kind, KINDS)
  const targets = list(raw.targets).map((item): TargetChange => {
    const target = record(item)
    return { from: day(target.from), days: whole(target.days, MIN_TARGET, MAX_TARGET) }
  })
  if (kind === 'weekly' && targets.length === 0) throw new Damaged()
  return {
    id: text(raw.id, 100),
    kind,
    name: text(raw.name, MAX_NAME_LENGTH),
    icon: text(raw.icon, 100),
    order: whole(raw.order, 0, 10_000),
    startDay: day(raw.startDay),
    targets: targets.sort((a, b) => (a.from < b.from ? -1 : 1)),
    pauses: list(raw.pauses).map((item): Pause => {
      const pause = record(item)
      const from = day(pause.from)
      const to = pause.to === null ? null : day(pause.to)
      if (to !== null && to < from) throw new Damaged()
      return { from, to }
    }),
    hidden: flag(raw.hidden),
    updatedAt: time(raw.updatedAt),
  }
}

function readEntry(value: unknown, habitIds: ReadonlySet<string>): Entry {
  const raw = record(value)
  const entry: Entry = { habitId: text(raw.habitId, 100), day: day(raw.day), updatedAt: time(raw.updatedAt) }
  if (!habitIds.has(entry.habitId)) throw new Damaged()
  if (raw.done !== undefined && flag(raw.done)) entry.done = true
  if (raw.slip !== undefined && flag(raw.slip)) entry.slip = true
  if (raw.prayers !== undefined) {
    const prayers: Partial<Record<Prayer, PrayerMark>> = {}
    for (const [name, mark] of Object.entries(record(raw.prayers))) {
      prayers[oneOf(name, PRAYERS)] = oneOf(mark, MARKS)
    }
    entry.prayers = prayers
  }
  return entry
}
