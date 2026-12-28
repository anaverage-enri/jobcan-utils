// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { readDays } from '../src/lib/attendance-table'
import { attendanceForm, rowId, type FixtureDay } from './fixtures/attendance-form'

function daysOf(year: number, month: number, days?: Record<number, FixtureDay>) {
  document.body.innerHTML = attendanceForm(year, month, days)
  return readDays(document)
}

describe('readDays', () => {
  it('reads one entry per day, not the total row', () => {
    const days = daysOf(2026, 12)

    expect(days).toHaveLength(31)
    expect(days[0]!.id).toBe(rowId(2026, 12, 1))
    // The ID the real page uses for 12/01, so the fixture can't drift from it.
    expect(days[0]!.id).toBe(1796050800)
  })

  it('agrees with the weekday Jobcan prints in every row', () => {
    for (const day of daysOf(2026, 12)) {
      const printed = document.getElementById(`tr_line_of_${day.id}`)!.querySelector('td')!.textContent!
      expect(day.isWeekend, printed).toBe(/Sat|Sun/.test(printed))
    }
  })

  it("finds each day's own inputs", () => {
    const day = daysOf(2026, 12, { 3: { clockIn: '08:57', clockOut: '18:02', breakTime: '01:00' } })[2]!

    expect(day.clockIn.value).toBe('08:57')
    expect(day.clockOut.value).toBe('18:02')
    expect(day.breakTime.value).toBe('01:00')
  })

  it('treats a day as not editable once its request is sent', () => {
    const days = daysOf(2026, 12, { 2: { requested: true } })

    expect(days[0]!.isEditable).toBe(true)
    expect(days[1]!.isEditable).toBe(false)
  })

  it('skips rows that have no time fields', () => {
    document.body.innerHTML = attendanceForm(2026, 12)
    document.getElementById(`start_${rowId(2026, 12, 1)}`)!.remove()

    expect(readDays(document)).toHaveLength(30)
  })

  it('returns nothing on a page without the table', () => {
    document.body.innerHTML = '<p>Please log in</p>'
    expect(readDays(document)).toEqual([])
  })
})
