import { describe, expect, it } from 'vitest'
import { addDays } from './day.ts'
import { stopHabit } from './habit.ts'
import { dayScore, habitCell, isNeededOn, overallCell, percent, weekOf } from './progress.ts'
import { doneOn, habit, log, prayed, slipOn } from './testing.ts'

const SAT = '2027-01-02'
const on = (offset: number) => addDays(SAT, offset)

describe('score of a day', () => {
  const prayer = habit('prayer', SAT)
  const creatine = habit('daily', SAT)
  const gym = habit('weekly', SAT)
  const quit = habit('quit', SAT)
  const habits = [prayer, gym, creatine, quit]

  it('gives every mark the same weight', () => {
    const logs = new Map([['prayer', log([prayed(SAT, ['fajr', 'dhuhr', 'asr'])])]])
    expect(dayScore(habits, logs, SAT)).toEqual({ done: 3, expected: 6 })
    expect(percent(dayScore(habits, logs, SAT))).toBe(50)
  })

  it('reaches 100% on a rest day, and stays there when the gym is added', () => {
    const logs = new Map([
      ['prayer', log([prayed(SAT)])],
      ['daily', doneOn(SAT)],
    ])
    expect(dayScore(habits, logs, SAT)).toEqual({ done: 6, expected: 6 })
    expect(dayScore(habits, new Map([...logs, ['weekly', doneOn(SAT)]]), SAT)).toEqual({ done: 7, expected: 7 })
  })

  it('is not lowered by starting over', () => {
    const logs = new Map([
      ['prayer', log([prayed(SAT)])],
      ['daily', doneOn(SAT)],
      ['quit', slipOn(SAT)],
    ])
    expect(percent(dayScore(habits, logs, SAT))).toBe(100)
  })

  it('asks for nothing before the first use', () => {
    expect(dayScore(habits, new Map(), '2026-12-20')).toEqual({ done: 0, expected: 0 })
    expect(percent(dayScore(habits, new Map(), '2026-12-20'))).toBeNull()
    expect(overallCell(habits, new Map(), '2026-12-20', SAT)).toBe('untracked')
  })

  it('measures an older day like any other once something is logged on it', () => {
    const logs = new Map([['daily', doneOn('2026-12-20')]])
    expect(dayScore(habits, logs, '2026-12-20')).toEqual({ done: 1, expected: 6 })
    const later = habit('daily', '2027-06-01', { id: 'reading' })
    expect(dayScore([...habits, later], logs, '2026-12-20')).toEqual({ done: 1, expected: 6 })
  })

  it('leaves out habits that are stopped, hidden or not started yet', () => {
    const later = habit('daily', on(5), { id: 'later' })
    const hidden = habit('daily', SAT, { id: 'hidden', hidden: true })
    expect(dayScore([stopHabit(creatine, SAT), later, hidden], new Map(), SAT)).toEqual({ done: 0, expected: 0 })
    expect(dayScore([later], new Map(), on(5))).toEqual({ done: 0, expected: 1 })
  })

  it('never rounds up to 100%', () => {
    expect(percent({ done: 399, expected: 400 })).toBe(99)
    expect(percent({ done: 400, expected: 400 })).toBe(100)
    expect(percent({ done: 0, expected: 4 })).toBe(0)
  })
})

describe('a weekly habit within the week', () => {
  const gym = habit('weekly', SAT)

  it('is asked for only when there is no rest day to spare', () => {
    expect(isNeededOn(gym, doneOn(), on(2))).toBe(false)
    expect(isNeededOn(gym, doneOn(), on(3))).toBe(true)
    expect(isNeededOn(gym, doneOn(on(0), on(1)), on(4))).toBe(false)
    expect(isNeededOn(gym, doneOn(on(0), on(1)), on(5))).toBe(true)
    expect(isNeededOn(gym, doneOn(on(0), on(1), on(2), on(3)), on(6))).toBe(false)
  })

  it('stops asking once the target is out of reach', () => {
    expect(isNeededOn(gym, doneOn(), on(4))).toBe(false)
    expect(isNeededOn(gym, doneOn(on(0)), on(6))).toBe(false)
  })

  it('asks for nothing extra in the week it started or stopped', () => {
    expect(isNeededOn(habit('weekly', on(3)), doneOn(), on(3))).toBe(false)
    expect(isNeededOn(stopHabit(gym, on(5)), doneOn(), on(3))).toBe(false)
  })

  it('counts from Saturday to Friday, up to today', () => {
    const days = doneOn(addDays(SAT, -1), on(0), on(3), on(6), on(7))
    expect(weekOf(gym, days, on(2), on(4))).toMatchObject({ start: SAT, count: 2, target: 4, met: false })
    expect(weekOf(gym, days, on(2), on(20))).toMatchObject({ count: 3 })
  })
})

describe('colour of a day on the map', () => {
  const today = on(3)

  it('locks the future', () => {
    expect(habitCell(habit('daily', SAT), doneOn(on(4)), on(4), today)).toBe('future')
    expect(overallCell([habit('daily', SAT)], new Map(), on(4), today)).toBe('future')
  })

  it('separates a missed day from a day that was never tracked', () => {
    const creatine = habit('daily', SAT)
    expect(habitCell(creatine, doneOn(), on(1), today)).toBe(0)
    expect(habitCell(creatine, doneOn(), addDays(SAT, -1), today)).toBe('untracked')
    expect(habitCell(creatine, doneOn(addDays(SAT, -1)), addDays(SAT, -1), today)).toBe(4)
    expect(habitCell(stopHabit(creatine, on(1)), doneOn(), on(1), today)).toBe('untracked')
  })

  it('deepens with every prayer', () => {
    const prayer = habit('prayer', SAT)
    const all = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
    const cells = [0, 1, 2, 4, 5].map((n) => habitCell(prayer, log([prayed(SAT, all.slice(0, n))]), SAT, today))
    expect(cells).toEqual([0, 1, 2, 3, 4])
  })

  it('fills clean days, and marks a new start without filling it', () => {
    const quit = habit('quit', SAT)
    expect(habitCell(quit, slipOn(on(1)), SAT, today)).toBe(4)
    expect(habitCell(quit, slipOn(on(1)), on(1), today)).toBe('slip')
    expect(habitCell(quit, slipOn(), today, today)).toBe(0)
    expect(habitCell(quit, slipOn(), addDays(SAT, -1), today)).toBe('untracked')
  })
})
