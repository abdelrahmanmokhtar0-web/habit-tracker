import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  calendarDay,
  dayEndsAt,
  daysBetween,
  eachDay,
  isDayKey,
  logicalDay,
  weekdayOf,
  weekStartOf,
} from './day.ts'

const original = process.env.TZ
const useZone = (zone: string) => {
  beforeAll(() => void (process.env.TZ = zone))
  afterAll(() => void (process.env.TZ = original))
}

const CAIRO = 'Africa/Cairo'

describe('the day ends at 4 AM', () => {
  useZone(CAIRO)

  it('keeps the night on the day before', () => {
    expect(logicalDay(new Date(2026, 11, 31, 23, 59), 4)).toBe('2026-12-31')
    expect(logicalDay(new Date(2027, 0, 1, 0, 0), 4)).toBe('2026-12-31')
    expect(logicalDay(new Date(2027, 0, 1, 3, 59, 59, 999), 4)).toBe('2026-12-31')
  })

  it('starts the new day at 4:00 exactly', () => {
    expect(logicalDay(new Date(2027, 0, 1, 4, 0), 4)).toBe('2027-01-01')
  })

  it('follows the hour the user picks', () => {
    const night = new Date(2027, 0, 1, 2, 30)
    expect(logicalDay(night, 0)).toBe('2027-01-01')
    expect(logicalDay(night, 2)).toBe('2027-01-01')
    expect(logicalDay(night, 3)).toBe('2026-12-31')
    expect(logicalDay(night, 6)).toBe('2026-12-31')
  })

  it('uses the local date, not the UTC one', () => {
    // 01:30 in Cairo is still the evening before in UTC, and vice versa at 4:30.
    const late = new Date('2027-01-10T23:30:00Z')
    expect(calendarDay(late)).toBe('2027-01-11')
    expect(logicalDay(late, 4)).toBe('2027-01-10')
    expect(logicalDay(new Date('2027-01-11T02:30:00Z'), 4)).toBe('2027-01-11')
  })
})

describe('daylight saving in Egypt', () => {
  useZone(CAIRO)

  it('runs on the Egyptian clock changes of 2026', () => {
    // Midnight does not exist on 24 April, and 23:00 happens twice on 29 October.
    expect(new Date(2026, 3, 24, 0, 0).getHours()).toBe(1)
    expect(new Date('2026-10-29T20:30:00Z').getHours()).toBe(23)
    expect(new Date('2026-10-29T21:30:00Z').getHours()).toBe(23)
  })

  it('ends the 23-hour day at 4 AM on the clock', () => {
    expect(logicalDay(new Date('2026-04-23T21:59:00Z'), 4)).toBe('2026-04-23') // 23:59
    expect(logicalDay(new Date('2026-04-23T22:00:00Z'), 4)).toBe('2026-04-23') // 01:00
    expect(logicalDay(new Date('2026-04-24T00:59:00Z'), 4)).toBe('2026-04-23') // 03:59
    expect(logicalDay(new Date('2026-04-24T01:00:00Z'), 4)).toBe('2026-04-24') // 04:00
  })

  it('ends the 25-hour day at 4 AM on the clock', () => {
    expect(logicalDay(new Date('2026-10-29T20:30:00Z'), 4)).toBe('2026-10-29') // 23:30, first time
    expect(logicalDay(new Date('2026-10-29T21:30:00Z'), 4)).toBe('2026-10-29') // 23:30, second time
    expect(logicalDay(new Date('2026-10-30T01:59:00Z'), 4)).toBe('2026-10-29') // 03:59
    expect(logicalDay(new Date('2026-10-30T02:00:00Z'), 4)).toBe('2026-10-30') // 04:00
  })

  it('knows when the day will end', () => {
    expect(dayEndsAt(new Date('2026-04-23T12:00:00Z'), 4).toISOString()).toBe('2026-04-24T01:00:00.000Z')
    expect(dayEndsAt(new Date('2026-10-29T12:00:00Z'), 4).toISOString()).toBe('2026-10-30T02:00:00.000Z')
    expect(dayEndsAt(new Date('2026-04-23T22:30:00Z'), 4).toISOString()).toBe('2026-04-24T01:00:00.000Z')
    // With a midnight end on a night that has no midnight, the day ends when the clock jumps to 1:00.
    expect(dayEndsAt(new Date('2026-04-23T12:00:00Z'), 0).toISOString()).toBe('2026-04-23T22:00:00.000Z')
  })

  it('never skips or repeats a day of the year', () => {
    const seen: string[] = []
    // Walk 2026 in real half hours, and note every change of day.
    for (let t = Date.UTC(2026, 0, 1, 12); t < Date.UTC(2026, 11, 31, 12); t += 1_800_000) {
      const day = logicalDay(new Date(t), 4)
      if (seen.at(-1) !== day) seen.push(day)
    }
    expect(seen).toEqual(eachDay('2026-01-01', '2026-12-31'))
  })
})

describe.each([CAIRO, 'UTC', 'America/New_York', 'Pacific/Kiritimati'])('calendar arithmetic in %s', (zone) => {
  useZone(zone)

  it('adds and counts days over clock changes, months and leap years', () => {
    expect(addDays('2026-04-23', 1)).toBe('2026-04-24')
    expect(addDays('2026-10-30', -1)).toBe('2026-10-29')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysBetween('2026-04-01', '2026-05-01')).toBe(30)
    expect(daysBetween('2026-05-01', '2026-04-01')).toBe(-30)
  })

  it('lists every day of a year once', () => {
    const days = eachDay('2026-01-01', '2026-12-31')
    expect(days).toHaveLength(365)
    expect(new Set(days).size).toBe(365)
    expect(eachDay('2028-01-01', '2028-12-31')).toHaveLength(366)
    expect(eachDay('2026-01-02', '2026-01-01')).toEqual([])
  })

  it('starts weeks on Saturday', () => {
    expect(weekdayOf('2026-12-31')).toBe(4) // Thursday
    expect(weekStartOf('2026-12-31')).toBe('2026-12-26')
    expect(weekStartOf('2026-12-26')).toBe('2026-12-26')
    expect(weekStartOf('2027-01-01')).toBe('2026-12-26')
    expect(weekStartOf('2027-01-02')).toBe('2027-01-02')
    expect(weekStartOf('1969-12-31')).toBe('1969-12-27')
  })

  it('moves between months', () => {
    expect(addMonths('2026-12-31', 1)).toBe('2027-01-01')
    expect(addMonths('2027-01-15', -1)).toBe('2026-12-01')
    expect(addMonths('2027-01-15', -13)).toBe('2025-12-01')
  })
})

describe('isDayKey', () => {
  it('accepts only real dates', () => {
    expect(isDayKey('2028-02-29')).toBe(true)
    for (const bad of ['2027-02-29', '2026-13-01', '2026-00-10', '2026-1-1', '26-01-01', '2026-01-01T00:00', 20260101, null]) {
      expect(isDayKey(bad)).toBe(false)
    }
  })
})
