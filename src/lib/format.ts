import { addDays, dateOf, monthOf, weekdayOf, yearOf, type DayKey } from '../domain/day.ts'
import type { Period } from '../domain/adherence.ts'
import { TIME_ZONE } from '../domain/prayer-times.ts'
import type { Prayer } from '../domain/types.ts'

/** Western digits everywhere, so every number can animate and columns line up. */
export const LOCALE = 'ar-EG-u-nu-latn'

const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const WEEKDAY_LETTERS = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س']
export const MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
]

export const PRAYER_NAMES: Record<Prayer, string> = {
  fajr: 'الفجر',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
}

export const weekdayName = (day: DayKey) => WEEKDAYS[weekdayOf(day)]!
export const weekdayLetter = (day: DayKey) => WEEKDAY_LETTERS[weekdayOf(day)]!
export const monthName = (day: DayKey) => MONTHS[monthOf(day) - 1]!

/** "31 ديسمبر", with the year when it is not the current one. */
export function shortDate(day: DayKey, today: DayKey): string {
  const date = `${dateOf(day)} ${monthName(day)}`
  return yearOf(day) === yearOf(today) ? date : `${date} ${yearOf(day)}`
}

/** "النهارده", "إمبارح", or the weekday. */
export function relativeDay(day: DayKey, today: DayKey): string {
  if (day === today) return 'النهارده'
  if (day === addDays(today, -1)) return 'إمبارح'
  if (day === addDays(today, -2)) return 'أول إمبارح'
  return weekdayName(day)
}

export const longDate = (day: DayKey, today: DayKey) => `${weekdayName(day)} ${shortDate(day, today)}`

export function periodName(period: Period, today: DayKey): string {
  const { unit, from, to } = period
  if (unit === 'month') return yearOf(from) === yearOf(today) ? monthName(from) : `${monthName(from)} ${yearOf(from)}`
  if (from <= today && today <= to) return 'الأسبوع ده'
  if (to === addDays(from, 6) && addDays(to, 7) >= today) return 'الأسبوع اللي فات'
  return monthOf(from) === monthOf(to)
    ? `${dateOf(from)} – ${shortDate(to, today)}`
    : `${dateOf(from)} ${monthName(from)} – ${shortDate(to, today)}`
}

const clock = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: TIME_ZONE,
})

/** "5:19". Morning or evening is clear from the name of the prayer. */
export function clockTime(date: Date): string {
  const parts = clock.formatToParts(date)
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${part('hour')}:${part('minute')}`
}

/** The hour the day ends at, as people say it. */
export const nightHour = (hour: number) => (hour === 0 ? '12 نص الليل' : hour < 4 ? `${hour} بالليل` : `${hour} الفجر`)

/** Arabic counts 3 to 10 in the plural, and everything else in the singular. */
const isPlural = (count: number) => count % 100 >= 3 && count % 100 <= 10

/** The unit that goes next to a number shown on its own. */
export const daysUnit = (count: number) => (isPlural(count) ? 'أيام' : 'يوم')
export const weeksUnit = (count: number) => (isPlural(count) ? 'أسابيع' : 'أسبوع')
export const fullDaysUnit = (count: number) => (isPlural(count) ? 'أيام كاملة' : 'يوم كامل')
export const passedDaysUnit = (count: number) => (isPlural(count) ? 'أيام عدّت' : 'يوم عدّى')

function count(n: number, one: string, two: string, few: string): string {
  if (n === 1) return one
  if (n === 2) return two
  return `${n} ${isPlural(n) ? few : one}`
}

export const days = (n: number) => count(n, 'يوم', 'يومين', 'أيام')
export const weeks = (n: number) => count(n, 'أسبوع', 'أسبوعين', 'أسابيع')
export const habitsCount = (n: number) => count(n, 'عادة', 'عادتين', 'عادات')

/** "الفجر والظهر والعصر" */
export const list = (items: readonly string[]) => items.map((item, i) => (i ? `و${item}` : item)).join(' ')
