import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatTime, parseTime, weekdayInJapan } from '../src/lib/time'

describe('parseTime', () => {
  it.each([
    ['09:00', 540],
    ['9:00', 540],
    ['0900', 540],
    ['900', 540],
    ['9', 540],
    [' 18:30 ', 1110],
    ['０９：００', 540],
    ['00:00', 0],
    ['25:30', 1530],
  ])('reads %j', (text, minutes) => {
    expect(parseTime(text)).toBe(minutes)
  })

  it.each(['', 'abc', '9:0', '9:', ':30', '09:60', '48:00', '60', '09:00:00', '-1:00'])('rejects %j', (text) => {
    expect(parseTime(text)).toBeNull()
  })
})

describe('formatTime', () => {
  it('pads to HH:MM and keeps hours past midnight', () => {
    expect(formatTime(545)).toBe('09:05')
    expect(formatTime(0)).toBe('00:00')
    expect(formatTime(1530)).toBe('25:30')
  })
})

describe('weekdayInJapan', () => {
  // Row timestamps of the December 2026 page, where 12/01 is a Tuesday.
  const FIRST_ROW = 1796050800
  const TUESDAY = 2

  afterEach(() => vi.unstubAllEnvs())

  it.each(['Asia/Ho_Chi_Minh', 'UTC', 'America/Los_Angeles', 'Asia/Tokyo'])(
    'matches the printed weekday for every row when the browser is in %s',
    (timeZone) => {
      vi.stubEnv('TZ', timeZone)

      for (let day = 0; day < 31; day++) {
        expect(weekdayInJapan(FIRST_ROW + day * 86400)).toBe((TUESDAY + day) % 7)
      }
    },
  )

  it('avoids the trap of reading the weekday in local time', () => {
    vi.stubEnv('TZ', 'Asia/Ho_Chi_Minh')
    expect(new Date(FIRST_ROW * 1000).getDay()).toBe(TUESDAY - 1)
  })
})
