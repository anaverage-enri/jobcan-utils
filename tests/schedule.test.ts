import { describe, expect, it } from 'vitest'
import { timesForDay, toSchedule, type Schedule, type TimeFields } from '../src/lib/schedule'
import { parseTime } from '../src/lib/time'

const fields: TimeFields = { mode: 'same', clockIn: '09:00', clockOut: '18:00', breakTime: '01:00', range: '10' }

function errorsFor(changes: Partial<TimeFields>) {
  const result = toSchedule({ ...fields, ...changes })
  return 'errors' in result ? result.errors : {}
}

describe('toSchedule', () => {
  it('turns typed text into minutes', () => {
    expect(toSchedule({ ...fields, mode: 'vary' })).toEqual({
      schedule: { clockIn: 540, clockOut: 1080, breakTime: 60, range: 10 },
    })
  })

  it('ignores the range, even an invalid one, when times stay the same', () => {
    expect(toSchedule({ ...fields, range: 'abc' })).toEqual({
      schedule: { clockIn: 540, clockOut: 1080, breakTime: 60, range: 0 },
    })
  })

  it('accepts a blank break', () => {
    expect(toSchedule({ ...fields, breakTime: ' ' })).toMatchObject({ schedule: { breakTime: null } })
  })

  it('points at every field that cannot be read', () => {
    const errors = errorsFor({ mode: 'vary', clockIn: '', clockOut: '6pm', breakTime: '60', range: '1.5' })
    expect(Object.keys(errors)).toEqual(['clockIn', 'clockOut', 'breakTime', 'range'])
  })

  it.each([
    ['clock-out before clock-in', { clockIn: '18:00', clockOut: '09:00' }, 'clockOut'],
    ['clock-out equal to clock-in', { clockOut: '09:00' }, 'clockOut'],
    ['a break as long as the day', { breakTime: '09:00' }, 'breakTime'],
    ['a range that could turn a day around', { mode: 'vary', range: '240' }, 'range'],
    ['a range that reaches before midnight', { mode: 'vary', clockIn: '00:05' }, 'range'],
  ] as const)('rejects %s', (_, changes, field) => {
    expect(Object.keys(errorsFor(changes))).toEqual([field])
  })

  it('accepts the widest range that still leaves working time', () => {
    // 09:00 to 18:00 with a 1-hour break leaves 480 minutes, so 239 each way is the limit.
    expect(errorsFor({ mode: 'vary', range: '239' })).toEqual({})
  })
})

describe('timesForDay', () => {
  const varied: Schedule = { clockIn: 540, clockOut: 1080, breakTime: 60, range: 10 }

  it('returns the exact times when nothing varies', () => {
    expect(timesForDay({ ...varied, range: 0 })).toEqual({
      clockIn: '09:00',
      clockOut: '18:00',
      breakTime: '01:00',
    })
  })

  it('leaves the break out when it is blank', () => {
    expect(timesForDay({ ...varied, breakTime: null }).breakTime).toBeNull()
  })

  it('reaches both ends of the range and never goes past them', () => {
    expect(timesForDay(varied, () => 0)).toMatchObject({ clockIn: '08:50', clockOut: '17:50' })
    expect(timesForDay(varied, () => 0.999999)).toMatchObject({ clockIn: '09:10', clockOut: '18:10' })
  })

  it('spreads clock-in and clock-out over every minute of the range, with a fixed break', () => {
    const days = Array.from({ length: 5000 }, () => timesForDay(varied))
    const minutes = (key: 'clockIn' | 'clockOut') => new Set(days.map((day) => parseTime(day[key])))
    const everyMinute = (from: number) => new Set(Array.from({ length: 21 }, (_, i) => from + i))

    expect(minutes('clockIn')).toEqual(everyMinute(530))
    expect(minutes('clockOut')).toEqual(everyMinute(1070))
    expect(new Set(days.map((day) => day.breakTime))).toEqual(new Set(['01:00']))
  })

  it('varies clock-in and clock-out independently', () => {
    const lengths = Array.from({ length: 200 }, () => {
      const day = timesForDay(varied)
      return parseTime(day.clockOut)! - parseTime(day.clockIn)!
    })
    expect(new Set(lengths).size).toBeGreaterThan(1)
  })
})
