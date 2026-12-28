import { formatTime, parseTime } from './time'

export type Mode = 'same' | 'vary'

/** What the person typed into the panel, kept as text until it is checked. */
export type TimeFields = {
  mode: Mode
  clockIn: string
  clockOut: string
  breakTime: string
  range: string
}

/** Checked times in minutes. "Same times" is simply a range of 0. */
export type Schedule = {
  clockIn: number
  clockOut: number
  breakTime: number | null
  range: number
}

export type DayTimes = {
  clockIn: string
  clockOut: string
  breakTime: string | null
}

export type FieldErrors = Partial<Record<'clockIn' | 'clockOut' | 'breakTime' | 'range', string>>

export function toSchedule(fields: TimeFields): { schedule: Schedule } | { errors: FieldErrors } {
  const errors: FieldErrors = {}

  const clockIn = parseTime(fields.clockIn)
  const clockOut = parseTime(fields.clockOut)
  const breakTime = fields.breakTime.trim() === '' ? null : parseTime(fields.breakTime)
  const range = fields.mode === 'vary' ? parseMinutes(fields.range) : 0

  if (clockIn === null) errors.clockIn = 'Enter a time like 09:00.'
  if (clockOut === null) errors.clockOut = 'Enter a time like 18:00.'
  if (breakTime === null && fields.breakTime.trim() !== '') {
    errors.breakTime = 'Enter a length like 01:00, or leave it blank.'
  }
  if (range === null) errors.range = 'Enter a whole number of minutes.'

  if (clockIn === null || clockOut === null || range === null || errors.breakTime) return { errors }

  const workingTime = clockOut - clockIn - (breakTime ?? 0)
  if (clockOut <= clockIn) {
    errors.clockOut = 'Clock-out has to be later than clock-in.'
  } else if (workingTime <= 0) {
    errors.breakTime = 'The break is as long as the whole day.'
  } else if (workingTime - 2 * range <= 0) {
    errors.range = 'With this range, a day could end before it starts. Use fewer minutes.'
  } else if (clockIn - range < 0) {
    errors.range = 'With this range, clock-in could fall before midnight. Use fewer minutes.'
  }

  return Object.keys(errors).length > 0 ? { errors } : { schedule: { clockIn, clockOut, breakTime, range } }
}

/** The times to enter for one day. Call it once per day so that each day varies. */
export function timesForDay(schedule: Schedule, random: () => number = Math.random): DayTimes {
  const vary = (time: number) => time - schedule.range + Math.floor(random() * (2 * schedule.range + 1))

  return {
    clockIn: formatTime(vary(schedule.clockIn)),
    clockOut: formatTime(vary(schedule.clockOut)),
    breakTime: schedule.breakTime === null ? null : formatTime(schedule.breakTime),
  }
}

function parseMinutes(text: string): number | null {
  const digits = text.normalize('NFKC').trim()
  return /^\d{1,3}$/.test(digits) ? Number(digits) : null
}
