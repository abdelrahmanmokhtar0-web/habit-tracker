import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eachDay } from './day.ts'
import { dayWithEarlyFajr, nextPrayer, prayerTimes, TIME_ZONE } from './prayer-times.ts'
import { PRAYERS, type CityId } from './types.ts'

const original = process.env.TZ
beforeAll(() => void (process.env.TZ = TIME_ZONE))
afterAll(() => void (process.env.TZ = original))

const clock = (time: Date) => {
  const text = time.toLocaleTimeString('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' })
  return Number(text.slice(0, 2)) * 60 + Number(text.slice(3, 5))
}
const minutes = (text: string) => Number(text.split(':')[0]) * 60 + Number(text.split(':')[1])

describe('prayer times by the Egyptian method', () => {
  // Published by the Egyptian General Authority of Survey for 23 January 2026.
  it.each([
    ['cairo', ['05:19', '12:07', '15:04', '17:24', '18:45']],
    ['aswan', ['05:07', '12:00', '15:07', '17:28', '18:45']],
  ] satisfies [CityId, string[]][])('matches the published times for %s within a minute', (city, published) => {
    const times = prayerTimes(city, '2026-01-23')
    PRAYERS.forEach((prayer, i) => {
      expect(Math.abs(clock(times[prayer]) - minutes(published[i]!))).toBeLessThanOrEqual(1)
    })
  })

  it('moves by an hour with the clock, not with the sun', () => {
    const gap = (from: string, to: string) => clock(prayerTimes('cairo', to).dhuhr) - clock(prayerTimes('cairo', from).dhuhr)
    expect(gap('2026-04-23', '2026-04-24')).toBe(60)
    expect(gap('2026-10-29', '2026-10-30')).toBe(-60)
  })

  it('gives five times in order for every day of the year', () => {
    for (const city of ['cairo', 'aswan'] as const) {
      for (const day of eachDay('2027-01-01', '2027-12-31')) {
        const times = PRAYERS.map((prayer) => prayerTimes(city, day)[prayer].getTime())
        expect(times.every((time, i) => time > (times[i - 1] ?? 0))).toBe(true)
        expect(prayerTimes(city, day).dhuhr.toLocaleDateString('en-CA', { timeZone: TIME_ZONE })).toBe(day)
      }
    }
  })

  it('finds the next prayer', () => {
    const times = prayerTimes('cairo', '2027-01-10')
    expect(nextPrayer(times, new Date(2027, 0, 10, 4, 30))).toBe('fajr')
    expect(nextPrayer(times, new Date(2027, 0, 10, 13, 0))).toBe('asr')
    expect(nextPrayer(times, new Date(2027, 0, 10, 23, 0))).toBeNull()
  })
})

describe('a Fajr that comes before the day ends', () => {
  it('is offered in April, when Fajr is due before 4 AM', () => {
    // 23 April 2026: Fajr in Cairo is at 3:47.
    expect(dayWithEarlyFajr('cairo', new Date(2026, 3, 23, 3, 40), 4)).toBeNull()
    expect(dayWithEarlyFajr('cairo', new Date(2026, 3, 23, 3, 50), 4)).toBe('2026-04-23')
    expect(dayWithEarlyFajr('cairo', new Date(2026, 3, 23, 4, 0), 4)).toBeNull()
  })

  it('is offered when the user ends the day later than Fajr', () => {
    expect(dayWithEarlyFajr('cairo', new Date(2027, 0, 10, 5, 30), 6)).toBe('2027-01-10')
    expect(dayWithEarlyFajr('cairo', new Date(2027, 0, 10, 5, 0), 6)).toBeNull()
  })

  it('stays out of the way the rest of the year', () => {
    expect(dayWithEarlyFajr('cairo', new Date(2027, 0, 10, 3, 59), 4)).toBeNull()
  })
})
