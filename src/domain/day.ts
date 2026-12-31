/**
 * Calendar days.
 *
 * A day is stored as the local date the user lived it on (`YYYY-MM-DD`), never as a
 * UTC timestamp. Two rules keep this correct through Egypt's clock changes:
 *
 *  1. "Which day is it now?" is answered from the wall clock (hours and minutes the
 *     user sees), not by subtracting hours from an instant. In late April midnight
 *     itself does not exist in Egypt, and subtracting would be an hour off.
 *  2. Arithmetic between days happens on the calendar date alone, so a 23-hour or a
 *     25-hour day still counts as exactly one day.
 */
export type DayKey = string

/** 0 = Sunday … 6 = Saturday. The week starts on Saturday in Egypt. */
export const WEEK_START = 6

/** Later than any real day. */
export const LAST_DAY: DayKey = '9999-12-31'

const DAY_MS = 86_400_000
const PATTERN = /^\d{4}-\d{2}-\d{2}$/

const pad = (n: number) => String(n).padStart(2, '0')

/** Days as a plain serial number. `Date.UTC` is only a calendar here, no zone is involved. */
function toSerial(day: DayKey): number {
  return Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))) / DAY_MS
}

function fromSerial(serial: number): DayKey {
  return new Date(serial * DAY_MS).toISOString().slice(0, 10)
}

export function isDayKey(value: unknown): value is DayKey {
  return typeof value === 'string' && PATTERN.test(value) && fromSerial(toSerial(value)) === value
}

export function makeDay(year: number, month: number, date: number): DayKey {
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(date)}`
}

/** The calendar date on the user's clock at this instant. */
export function calendarDay(now: Date): DayKey {
  return makeDay(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

/** The day a tap belongs to: before `dayEndHour`, the night still counts as the day before. */
export function logicalDay(now: Date, dayEndHour: number): DayKey {
  const day = calendarDay(now)
  return now.getHours() < dayEndHour ? addDays(day, -1) : day
}

/** The instant the current logical day ends. */
export function dayEndsAt(now: Date, dayEndHour: number): Date {
  const next = addDays(logicalDay(now, dayEndHour), 1)
  return new Date(yearOf(next), monthOf(next) - 1, dateOf(next), dayEndHour)
}

export const yearOf = (day: DayKey) => Number(day.slice(0, 4))
/** 1 = January */
export const monthOf = (day: DayKey) => Number(day.slice(5, 7))
export const dateOf = (day: DayKey) => Number(day.slice(8, 10))

export function addDays(day: DayKey, count: number): DayKey {
  return fromSerial(toSerial(day) + count)
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: DayKey, to: DayKey): number {
  return toSerial(to) - toSerial(from)
}

/** 0 = Sunday … 6 = Saturday */
export function weekdayOf(day: DayKey): number {
  return (((toSerial(day) + 4) % 7) + 7) % 7
}

export function weekStartOf(day: DayKey): DayKey {
  return addDays(day, -((weekdayOf(day) - WEEK_START + 7) % 7))
}

export function monthStartOf(day: DayKey): DayKey {
  return `${day.slice(0, 7)}-01`
}

export function addMonths(day: DayKey, count: number): DayKey {
  const months = yearOf(day) * 12 + (monthOf(day) - 1) + count
  return makeDay(Math.floor(months / 12), (((months % 12) + 12) % 12) + 1, 1)
}

/** Every day from `from` to `to`, both included. Empty when `to` is before `from`. */
export function eachDay(from: DayKey, to: DayKey): DayKey[] {
  const start = toSerial(from)
  const length = Math.max(0, toSerial(to) - start + 1)
  return Array.from({ length }, (_, i) => fromSerial(start + i))
}

export const minDay = (a: DayKey, b: DayKey) => (a < b ? a : b)
export const maxDay = (a: DayKey, b: DayKey) => (a > b ? a : b)
