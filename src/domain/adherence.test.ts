import { describe, expect, it } from 'vitest'
import { adherence, lastMonths, lastWeeks, monthPeriod, overallAdherence, weekPeriod } from './adherence.ts'
import { addDays, eachDay } from './day.ts'
import { stopHabit } from './habit.ts'
import { doneOn, habit, log, prayed, slipOn } from './testing.ts'

const SAT = '2027-01-02'
const on = (offset: number) => addDays(SAT, offset)

describe('periods', () => {
  it('runs weeks from Saturday to Friday', () => {
    expect(weekPeriod('2027-01-06')).toEqual({ unit: 'week', from: '2027-01-02', to: '2027-01-08' })
    expect(lastWeeks('2027-01-06', 3).map((week) => week.from)).toEqual(['2026-12-19', '2026-12-26', '2027-01-02'])
  })

  it('runs months to their last day', () => {
    expect(monthPeriod('2028-02-10')).toEqual({ unit: 'month', from: '2028-02-01', to: '2028-02-29' })
    expect(lastMonths('2027-01-31', 3).map((month) => month.from)).toEqual(['2026-11-01', '2026-12-01', '2027-01-01'])
  })
})

describe('daily adherence', () => {
  const creatine = habit('daily', SAT)
  const week = weekPeriod(SAT)

  it('does not hold today against the user until it is over', () => {
    expect(adherence(creatine, doneOn(on(0), on(1)), week, on(2))).toEqual({ done: 2, expected: 2 })
    expect(adherence(creatine, doneOn(on(0), on(1), on(2)), week, on(2))).toEqual({ done: 3, expected: 3 })
    expect(adherence(creatine, doneOn(on(0), on(1)), week, on(3))).toEqual({ done: 2, expected: 3 })
  })

  it('does not count days before the first use as missed', () => {
    const january = monthPeriod(SAT)
    expect(adherence(habit('daily', '2027-01-20'), doneOn(), january, '2027-01-22')).toEqual({ done: 0, expected: 2 })
    expect(adherence(creatine, doneOn(), weekPeriod('2026-12-20'), SAT)).toEqual({ done: 0, expected: 0 })
  })

  it('does not count the days it was stopped', () => {
    expect(adherence(stopHabit(creatine, on(2)), doneOn(on(0)), week, on(6))).toEqual({ done: 1, expected: 2 })
  })

  it('counts prayers one by one', () => {
    const days = log([prayed(on(0)), prayed(on(1), ['fajr', 'isha']), prayed(on(2), ['fajr'])])
    expect(adherence(habit('prayer', SAT), days, week, on(2))).toEqual({ done: 8, expected: 11 })
  })
})

describe('weekly adherence (gym)', () => {
  const gym = habit('weekly', SAT)

  it('shows this week as progress towards the target', () => {
    expect(adherence(gym, doneOn(on(0), on(1)), weekPeriod(SAT), on(3))).toEqual({ done: 2, expected: 4 })
  })

  it('does not reward extra days beyond the target', () => {
    const all = doneOn(...eachDay(on(0), on(6)), on(7))
    expect(adherence(gym, all, weekPeriod(SAT), on(14))).toEqual({ done: 4, expected: 4 })
    expect(adherence(gym, all, monthPeriod(SAT), on(14))).toEqual({ done: 5, expected: 8 })
  })

  it('does not hold an unfinished week against the month', () => {
    const days = doneOn(on(0), on(1), on(2), on(3), on(7))
    expect(adherence(gym, days, monthPeriod(SAT), on(9))).toEqual({ done: 5, expected: 5 })
  })

  it('does not hold a short first week against the user', () => {
    const thursday = habit('weekly', '2026-12-31')
    expect(adherence(thursday, doneOn(), weekPeriod('2026-12-31'), '2027-01-01')).toEqual({ done: 0, expected: 0 })
    expect(adherence(thursday, doneOn(), monthPeriod('2026-12-31'), '2027-01-20')).toEqual({ done: 0, expected: 0 })
  })

  it('puts every week in exactly one month', () => {
    const everyDay = habit('weekly', '2026-01-03', { targets: [{ from: '2026-01-03', days: 7 }] })
    const days = doneOn(...eachDay('2026-01-03', '2026-12-25'))
    const months = lastMonths('2026-12-31', 12).map((month) => adherence(everyDay, days, month, '2027-01-30').done)
    expect(months.reduce((a, b) => a + b)).toBe(51 * 7)
  })
})

describe('adherence of a habit being given up', () => {
  it('is the share of clean days', () => {
    const quit = habit('quit', SAT)
    expect(adherence(quit, slipOn(on(2)), weekPeriod(SAT), on(5))).toEqual({ done: 4, expected: 5 })
    expect(adherence(quit, slipOn(), weekPeriod(SAT), SAT)).toEqual({ done: 0, expected: 0 })
  })
})

describe('adherence over everything', () => {
  it('adds up the days, today only as far as it is done', () => {
    const habits = [habit('prayer', SAT), habit('daily', SAT), habit('quit', SAT)]
    const logs = new Map([
      ['prayer', log([prayed(on(0)), prayed(on(1), ['fajr'])])],
      ['daily', doneOn(on(0))],
    ])
    expect(overallAdherence(habits, logs, weekPeriod(SAT), on(1))).toEqual({ done: 7, expected: 7 })
    expect(overallAdherence(habits, logs, weekPeriod(SAT), on(2))).toEqual({ done: 7, expected: 12 })
  })
})
