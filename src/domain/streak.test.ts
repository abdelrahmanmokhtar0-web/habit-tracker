import { describe, expect, it } from 'vitest'
import { addDays, eachDay } from './day.ts'
import { resumeHabit, setTarget, stopHabit } from './habit.ts'
import { cleanDays, fullDayStreak, streakOf } from './streak.ts'
import { doneOn, habit, log, prayed, slipOn } from './testing.ts'

// 2027-01-02 is a Saturday, so it opens a week.
const SAT = '2027-01-02'

describe('daily streak', () => {
  const creatine = habit('daily', '2027-01-01')

  it('counts consecutive days', () => {
    expect(streakOf(creatine, doneOn('2027-01-01', '2027-01-02', '2027-01-03'), '2027-01-03')).toEqual({
      current: 3,
      longest: 3,
    })
  })

  it('waits for today instead of breaking', () => {
    const days = doneOn('2027-01-01', '2027-01-02')
    expect(streakOf(creatine, days, '2027-01-03').current).toBe(2)
    expect(streakOf(creatine, days, '2027-01-04').current).toBe(0)
  })

  it('restarts after a missed day and remembers the longest', () => {
    const days = doneOn(...eachDay('2027-01-01', '2027-01-05'), '2027-01-07', '2027-01-08')
    expect(streakOf(creatine, days, '2027-01-08')).toEqual({ current: 2, longest: 5 })
  })

  it('is joined again when the missed day is logged later', () => {
    const days = doneOn(...eachDay('2027-01-01', '2027-01-08'))
    expect(streakOf(creatine, days, '2027-01-08')).toEqual({ current: 8, longest: 8 })
  })

  it('does not start with a failure, and accepts days from before the start', () => {
    expect(streakOf(creatine, doneOn(), '2027-01-01')).toEqual({ current: 0, longest: 0 })
    const days = doneOn('2026-12-30', '2026-12-31', '2027-01-01')
    expect(streakOf(creatine, days, '2027-01-01')).toEqual({ current: 3, longest: 3 })
  })

  it('ignores anything logged after today', () => {
    expect(streakOf(creatine, doneOn('2027-01-01', '2027-01-02'), '2027-01-01').current).toBe(1)
  })

  it('counts straight through both clock changes', () => {
    const start = '2026-04-20'
    const all = habit('daily', start)
    expect(streakOf(all, doneOn(...eachDay(start, '2026-04-28')), '2026-04-28').current).toBe(9)
    expect(streakOf(all, doneOn(...eachDay(start, '2026-11-02')), '2026-11-02').current).toBe(197)
  })

  it('survives a stop', () => {
    const stopped = stopHabit(creatine, '2027-01-04')
    const days = doneOn(...eachDay('2027-01-01', '2027-01-03'))
    expect(streakOf(stopped, days, '2027-02-20').current).toBe(3)

    const resumed = resumeHabit(stopped, '2027-02-21')
    expect(streakOf(resumed, days, '2027-02-21').current).toBe(3)
    expect(streakOf(resumed, days, '2027-02-22').current).toBe(0)
    expect(streakOf(resumed, doneOn(...days.keys(), '2027-02-21'), '2027-02-22').current).toBe(4)
  })

  it('leaves nothing behind when stopped and resumed on the same day', () => {
    expect(resumeHabit(stopHabit(creatine, '2027-01-04'), '2027-01-04').pauses).toEqual([])
  })
})

describe('prayer streak', () => {
  const prayer = habit('prayer', '2027-01-01')

  it('needs all five', () => {
    const days = log([prayed('2027-01-01'), prayed('2027-01-02', ['fajr', 'dhuhr', 'asr', 'maghrib']), prayed('2027-01-03')])
    expect(streakOf(prayer, days, '2027-01-03')).toEqual({ current: 1, longest: 1 })
  })

  it('counts the mosque like any other prayer', () => {
    const days = log([prayed('2027-01-01', undefined, 'mosque'), prayed('2027-01-02')])
    expect(streakOf(prayer, days, '2027-01-02').current).toBe(2)
  })
})

describe('weekly streak (gym)', () => {
  const gym = habit('weekly', SAT)
  const week = (index: number, ...offsets: number[]) => offsets.map((offset) => addDays(SAT, index * 7 + offset))

  it('counts weeks, and rest days do not break it', () => {
    const days = doneOn(...week(0, 0, 1, 3, 6), ...week(1, 2, 3, 4, 5), ...week(2, 0, 2, 4, 6))
    expect(streakOf(gym, days, addDays(SAT, 20))).toEqual({ current: 3, longest: 3 })
  })

  it('does not break while this week is still running', () => {
    const days = doneOn(...week(0, 0, 1, 2, 3), ...week(1, 0))
    // Friday, the last day of a week that can no longer reach 4.
    expect(streakOf(gym, days, addDays(SAT, 13)).current).toBe(1)
    expect(streakOf(gym, days, addDays(SAT, 14)).current).toBe(0)
    expect(streakOf(gym, days, addDays(SAT, 14)).longest).toBe(1)
  })

  it('grows the moment the target is reached', () => {
    const days = doneOn(...week(0, 0, 1, 2, 3))
    expect(streakOf(gym, days, addDays(SAT, 2)).current).toBe(0)
    expect(streakOf(gym, days, addDays(SAT, 3)).current).toBe(1)
  })

  it('counts a week once, however many extra days it has', () => {
    expect(streakOf(gym, doneOn(...week(0, 0, 1, 2, 3, 4, 5, 6)), addDays(SAT, 6)).current).toBe(1)
  })

  it('follows the target the user sets, without rewriting the past', () => {
    const today = addDays(SAT, 15)
    const days = doneOn(...week(0, 0, 1, 2, 3), ...week(1, 0, 1, 2), ...week(2, 0, 1))
    expect(streakOf(gym, days, today)).toEqual({ current: 0, longest: 1 })

    const easier = setTarget(gym, 2, today)
    expect(streakOf(easier, days, today)).toEqual({ current: 1, longest: 1 })

    const harder = setTarget(gym, 6, today)
    expect(streakOf(harder, doneOn(...week(0, 0, 1, 2, 3), ...week(1, 0, 1, 2, 3)), today).current).toBe(2)
  })

  it('keeps one target per week when it is changed back and forth', () => {
    const today = addDays(SAT, 15)
    const changed = setTarget(setTarget(setTarget(gym, 2, today), 6, today), 3, today)
    expect(changed.targets).toEqual([
      { from: SAT, days: 4 },
      { from: addDays(SAT, 14), days: 3 },
    ])
    expect(setTarget(changed, 4, today).targets).toEqual([{ from: SAT, days: 4 }])
  })

  it('forgives the first week when it starts in the middle', () => {
    const thursday = habit('weekly', '2026-12-31')
    const days = doneOn('2026-12-31', ...week(0, 0, 1, 2, 3))
    expect(streakOf(thursday, days, addDays(SAT, 6))).toEqual({ current: 1, longest: 1 })
    // Earlier weeks logged by hand still count, and the short week does not cut them off.
    const earlier = doneOn('2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', ...days.keys())
    expect(streakOf(thursday, earlier, addDays(SAT, 6)).current).toBe(2)
  })

  it('skips the weeks it was stopped in', () => {
    const stopped = resumeHabit(stopHabit(gym, addDays(SAT, 9)), addDays(SAT, 24))
    const days = doneOn(...week(0, 0, 1, 2, 3), ...week(4, 0, 1, 2, 3))
    expect(streakOf(stopped, days, addDays(SAT, 31)).current).toBe(2)
  })
})

describe('a habit being given up', () => {
  const quit = habit('quit', '2027-01-01')

  it('adds a day once it is over', () => {
    expect(cleanDays(quit, slipOn(), '2027-01-01')).toEqual({ current: 0, longest: 0, total: 0 })
    expect(cleanDays(quit, slipOn(), '2027-01-02')).toEqual({ current: 1, longest: 1, total: 1 })
    expect(cleanDays(quit, slipOn(), '2027-01-11')).toEqual({ current: 10, longest: 10, total: 10 })
  })

  it('starts the counter over and keeps the total and the longest run', () => {
    const slip = slipOn('2027-01-11')
    expect(cleanDays(quit, slip, '2027-01-11')).toEqual({ current: 0, longest: 10, total: 10 })
    expect(cleanDays(quit, slip, '2027-01-12')).toEqual({ current: 0, longest: 10, total: 10 })
    expect(cleanDays(quit, slip, '2027-01-13')).toEqual({ current: 1, longest: 10, total: 11 })
    expect(cleanDays(quit, slip, '2027-01-31')).toEqual({ current: 19, longest: 19, total: 29 })
  })

  it('keeps the history when it happens more than once', () => {
    const slips = slipOn('2027-01-06', '2027-01-07', '2027-01-20')
    expect(cleanDays(quit, slips, '2027-01-25')).toEqual({ current: 4, longest: 12, total: 5 + 12 + 4 })
  })

  it('goes back exactly when undone', () => {
    const undone = log([{ habitId: 'quit', day: '2027-01-11', updatedAt: 2 }])
    expect(cleanDays(quit, undone, '2027-01-11')).toEqual({ current: 10, longest: 10, total: 10 })
  })

  it('counts from an earlier start when the user sets one', () => {
    expect(cleanDays({ ...quit, startDay: '2026-12-01' }, slipOn(), '2027-01-01').current).toBe(31)
  })

  it('does not count the days it was stopped', () => {
    const stopped = resumeHabit(stopHabit(quit, '2027-01-04'), '2027-01-09')
    expect(cleanDays(stopped, slipOn(), '2027-01-11')).toEqual({ current: 5, longest: 5, total: 5 })
  })

  it('counts calendar days over the clock changes', () => {
    const spring = habit('quit', '2026-04-20')
    expect(cleanDays(spring, slipOn(), '2026-04-27').current).toBe(7)
    expect(cleanDays(spring, slipOn(), '2026-11-02').current).toBe(196)
  })
})

describe('full days in a row', () => {
  const prayer = habit('prayer', '2027-01-01')
  const creatine = habit('daily', '2027-01-01')
  const quit = habit('quit', '2027-01-01')
  const habits = [prayer, creatine, quit]

  it('needs every habit of the day, and ignores the one being given up', () => {
    const logs = new Map([
      ['prayer', log([prayed('2027-01-01'), prayed('2027-01-02'), prayed('2027-01-03')])],
      ['daily', doneOn('2027-01-01', '2027-01-03')],
      ['quit', slipOn('2027-01-03')],
    ])
    expect(fullDayStreak(habits, logs, '2027-01-03')).toEqual({ current: 1, longest: 1 })
    expect(fullDayStreak(habits, logs, '2027-01-04').current).toBe(1)
    expect(fullDayStreak(habits, logs, '2027-01-05').current).toBe(0)
  })

  it('pauses when everything is stopped', () => {
    const stopped = [stopHabit(creatine, '2027-01-03')]
    const logs = new Map([['daily', doneOn('2027-01-01', '2027-01-02')]])
    expect(fullDayStreak(stopped, logs, '2027-01-20').current).toBe(2)
  })

  it('is empty without habits', () => {
    expect(fullDayStreak([], new Map(), '2027-01-20')).toEqual({ current: 0, longest: 0 })
  })
})
