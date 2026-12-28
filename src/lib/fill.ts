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

const TINT = '#fff4cc'

/** Fills the table, and remembers what it wrote so that it can be replaced or undone. */
export function createFiller(page: ParentNode) {
  const written = new Map<HTMLInputElement, { before: string; after: string }>()

  function fill(schedule: Schedule, options: FillOptions, random?: () => number): FillSummary {
    // Start again from the original page, so the result only depends on the current settings.
    undo()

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

    const before = new Map([...updates.keys()].map((input) => [input, input.value]))
    write(updates)
    before.forEach((value, input) => {
      written.set(input, { before: value, after: input.value })
      input.style.backgroundColor = TINT
    })

    return summary
  }

  /** Puts back what was there before, except where the cell was edited or its request sent since. */
  function undo(): void {
    const updates: Updates = new Map()

    for (const day of readDays(page)) {
      for (const input of cellsOf(day)) {
        const record = written.get(input)
        if (record && day.isEditable && input.value === record.after) updates.set(input, record.before)
      }
    }

    written.forEach((_, input) => (input.style.backgroundColor = ''))
    written.clear()
    write(updates)
  }

  return { fill, undo }
}

/**
 * Tells Jobcan about times that differ from the ones it sent, and returns how many days have them.
 *
 * A browser can put unsaved times back into the page, as Firefox does after a reload. Jobcan doesn't notice,
 * so it would go on showing those times but leave them out when saving.
 */
export function announceUnsavedTimes(page: ParentNode): number {
  let days = 0

  for (const day of readDays(page)) {
    if (!day.isEditable) continue

    const unsaved = cellsOf(day).filter((input) => input.value !== input.defaultValue)
    unsaved.forEach(announceChange)
    if (unsaved.length > 0) days++
  }

  return days
}

function cellsOf(day: Day): HTMLInputElement[] {
  return [day.clockIn, day.clockOut, day.breakTime]
}

/** The cells to write for one day. */
function planDay(day: Day, schedule: Schedule, options: FillOptions, random?: () => number): Updates {
  const times = timesForDay(schedule, random)
  const updates: Updates = new Map()

  for (const cell of ['clockIn', 'clockOut', 'breakTime'] as const) {
    const input = day[cell]
    const value = times[cell]
    if (value === null || !acceptsTyping(input)) continue
    if (options.keepExisting && input.value !== '') continue
    updates.set(input, value)
  }

  return updates
}

/** Jobcan locks the clock cells of business trips, and uses hidden inputs in columns it only displays. */
function acceptsTyping(input: HTMLInputElement): boolean {
  return !input.readOnly && !input.disabled && input.type !== 'hidden'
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
  updates.forEach((_, input) => announceChange(input))
}

/** Jobcan's cells react to `change`: it recalculates the row and marks it to be saved. */
function announceChange(input: HTMLInputElement): void {
  input.dispatchEvent(new Event('change', { bubbles: true }))
}
