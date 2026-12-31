import type { DayKey } from './day.ts'

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export type Prayer = (typeof PRAYERS)[number]
/** `mosque` means prayed, and in the mosque. */
export type PrayerMark = 'done' | 'mosque'

/**
 * - `prayer`  the five daily prayers
 * - `daily`   one mark a day
 * - `weekly`  a number of days a week; rest days are part of the plan
 * - `quit`    something being given up; counts clean days
 */
export type HabitKind = 'prayer' | 'daily' | 'weekly' | 'quit'

/** Both ends included. `to: null` means the habit is still paused. */
export interface Pause {
  from: DayKey
  to: DayKey | null
}

/** A weekly target and the week it took effect, so changing it never rewrites the past. */
export interface TargetChange {
  from: DayKey
  days: number
}

export interface Habit {
  id: string
  kind: HabitKind
  name: string
  icon: string
  order: number
  /** Tracking starts here. Earlier days are never counted as missed. */
  startDay: DayKey
  /** Only for `weekly`, oldest first. */
  targets: TargetChange[]
  pauses: Pause[]
  /** Kept off every screen except Settings. */
  hidden: boolean
  updatedAt: number
}

export interface Entry {
  habitId: string
  day: DayKey
  /** `daily` and `weekly` */
  done?: true
  /** `prayer` */
  prayers?: Partial<Record<Prayer, PrayerMark>>
  /** `quit`: the counter restarted on this day */
  slip?: true
  updatedAt: number
}

export const CITY_IDS = ['cairo', 'aswan'] as const
export type CityId = (typeof CITY_IDS)[number]

export const THEMES = ['system', 'light', 'dark'] as const
export type Theme = (typeof THEMES)[number]

export interface Settings {
  id: 'app'
  city: CityId
  theme: Theme
  /** The hour (0–6) the day ends at. */
  dayEndHour: number
  mosque: boolean
  haptics: boolean
  firstDay: DayKey
  firstUseAt: number
  lastBackupAt: number | null
  backupSnoozedUntil: number | null
  installHintDismissed: boolean
  updatedAt: number
}

export type HabitLog = ReadonlyMap<DayKey, Entry>
export type Logs = ReadonlyMap<string, HabitLog>

export interface AppData {
  settings: Settings
  habits: readonly Habit[]
  logs: Logs
}

export const EMPTY_LOG: HabitLog = new Map()

export const MIN_TARGET = 1
export const MAX_TARGET = 7
export const MAX_DAY_END_HOUR = 6
export const MAX_NAME_LENGTH = 40
