import { describe, expect, it } from 'vitest'
import { formatTime, parseTime } from '../src/lib/time'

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
