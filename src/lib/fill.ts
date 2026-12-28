import { readDays, type Day } from './attendance-table'
import { timesForDay, type Schedule } from './schedule'
import { parseTime } from './time'

export type FillOptions = {
  keepExisting: boolean
  skipHolidays: boolean
}

/** How many weekdays were filled or left alone, and why. Weekends are not counted. */
export type FillSummary = {
  filled: number
  kept: number
  holidays: number
  notEditable: number
}

type Updates = Map<HTMLInputElement, string>

export function createFiller(page: ParentNode) {
  function fill(schedule: Schedule, options: FillOptions, random?: () => number): FillSummary {
    const summary: FillSummary = { filled: 0, kept: 0, holidays: 0, notEditable: 0 }
    const updates: Updates = new Map()

    for (const day of readDays(page)) {
      if (day.isWeekend) continue

      if (!day.isEditable) {
        summary.notEditable++
      } else if (options.skipHolidays && day.hasHolidayType) {
        summary.holidays++
      } else {
        const dayUpdates = planDay(day, schedule, options, random)
        if (dayUpdates.size > 0 && hasWorkingTime(day, dayUpdates)) {
          dayUpdates.forEach((value, input) => updates.set(input, value))
          summary.filled++
        } else {
          summary.kept++
        }
      }
    }

    write(updates)
    return summary
  }

  return { fill }
}

/** The cells to write for one day. */
function planDay(day: Day, schedule: Schedule, options: FillOptions, random?: () => number): Updates {
  const times = timesForDay(schedule, random)
  const updates: Updates = new Map()

  for (const cell of ['clockIn', 'clockOut', 'breakTime'] as const) {
    const input = day[cell]
    const value = times[cell]
    if (value === null || input.readOnly) continue
    if (options.keepExisting && input.value !== '') continue
    updates.set(input, value)
  }

  return updates
}

/**
 * Whether the new times fit with the ones that stay in the row. Jobcan saves the whole month in one go,
 * so a single day that ends before it starts could stop everything from being saved.
 */
function hasWorkingTime(day: Day, updates: Updates): boolean {
  const minutes = (input: HTMLInputElement) => parseTime(updates.get(input) ?? input.value)

  const clockIn = minutes(day.clockIn)
  const clockOut = minutes(day.clockOut)
  return clockIn !== null && clockOut !== null && clockOut - clockIn - (minutes(day.breakTime) ?? 0) > 0
}

/** Does what typing would do. Jobcan checks a whole row on each change, so every value goes in first. */
function write(updates: Updates): void {
  updates.forEach((value, input) => (input.value = value))
  updates.forEach((_, input) => input.dispatchEvent(new Event('change', { bubbles: true })))
}
