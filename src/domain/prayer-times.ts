import { CalculationMethod, Coordinates, PrayerTimes } from 'adhan'
import { calendarDay, dateOf, logicalDay, monthOf, yearOf, type DayKey } from './day.ts'
import { PRAYERS, type CityId, type Prayer } from './types.ts'

export const TIME_ZONE = 'Africa/Cairo'

export const CITIES: Record<CityId, { name: string; latitude: number; longitude: number }> = {
  cairo: { name: 'القاهرة', latitude: 30.0444, longitude: 31.2357 },
  aswan: { name: 'أسوان', latitude: 24.0889, longitude: 32.8998 },
}

export type PrayerSchedule = Record<Prayer, Date>

/** The day's prayer times by the Egyptian General Authority of Survey method. */
export function prayerTimes(city: CityId, day: DayKey): PrayerSchedule {
  const { latitude, longitude } = CITIES[city]
  // adhan reads only the calendar date. Noon stays on that date whatever the clocks do.
  const date = new Date(yearOf(day), monthOf(day) - 1, dateOf(day), 12)
  const { fajr, dhuhr, asr, maghrib, isha } = new PrayerTimes(
    new Coordinates(latitude, longitude),
    date,
    CalculationMethod.Egyptian(),
  )
  return { fajr, dhuhr, asr, maghrib, isha }
}

/** The first prayer of the day that has not come yet. */
export function nextPrayer(schedule: PrayerSchedule, now: Date): Prayer | null {
  return PRAYERS.find((prayer) => schedule[prayer] > now) ?? null
}

/**
 * Fajr can come before the day ends: in April it is due shortly before 4 AM, and the user may
 * choose a later end than that. It belongs to the day that is about to begin, so while the old
 * day is still open this returns the new day once its Fajr is due.
 */
export function dayWithEarlyFajr(city: CityId, now: Date, dayEndHour: number): DayKey | null {
  const next = calendarDay(now)
  if (next === logicalDay(now, dayEndHour)) return null
  return now >= prayerTimes(city, next).fajr ? next : null
}
