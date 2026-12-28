// @vitest-environment jsdom
/// <reference types="vitest/jsdom" />
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFiller, type FillOptions } from '../src/lib/fill'
import type { Schedule } from '../src/lib/schedule'
import { attendanceForm, rowId, type FixtureDay } from './fixtures/attendance-form'

const same: Schedule = { clockIn: 540, clockOut: 1080, breakTime: 60, range: 0 }
const varied: Schedule = { ...same, range: 10 }
const defaults: FillOptions = { keepExisting: true, skipHolidays: true }
const FILLED = ['09:00', '18:00', '01:00']
const BLANK = ['', '', '']

// December 2026 starts on a Tuesday and has 23 weekdays.
const WEEKENDS = [5, 6, 12, 13, 19, 20, 26, 27]

function open(days?: Record<number, FixtureDay>) {
  document.body.innerHTML = attendanceForm(2026, 12, days)
  return createFiller(document)
}

const field = (name: string, day: number) =>
  document.getElementById(`${name}_${rowId(2026, 12, day)}`) as HTMLInputElement

const times = (day: number) => ['start', 'end', 'rest'].map((name) => field(name, day).value)

/** Stands in for Jobcan's own `cellBlur`, which each cell calls from its `onchange` attribute. */
const cellBlur = vi.fn()

beforeEach(() => {
  cellBlur.mockReset()
  Object.assign(jsdom.window, { cellBlur })
})

describe('fill', () => {
  it('fills Monday to Friday and leaves weekends blank', () => {
    const summary = open().fill(same, defaults)

    expect(summary).toEqual({ filled: 23, kept: 0, holidays: 0, notEditable: 0 })
    for (let day = 1; day <= 31; day++) {
      expect(times(day), `12/${day}`).toEqual(WEEKENDS.includes(day) ? BLANK : FILLED)
    }
  })

  it('gives each day its own times within the range when they vary', () => {
    open().fill(varied, defaults)

    const clockIns = Array.from({ length: 31 }, (_, i) => times(i + 1)[0]!).filter(Boolean)
    expect(clockIns).toHaveLength(23)
    expect(new Set(clockIns).size).toBeGreaterThan(1)
    expect(clockIns.every((time) => time >= '08:50' && time <= '09:10')).toBe(true)
    expect(times(1)[2]).toBe('01:00')
  })

  it('never touches a day whose request is already sent', () => {
    const summary = open({ 1: { requested: true } }).fill(same, { keepExisting: false, skipHolidays: false })

    expect(summary).toMatchObject({ filled: 22, notEditable: 1 })
    expect(times(1)).toEqual(BLANK)
  })

  it('skips holidays unless told otherwise', () => {
    const filler = open({ 24: { holidayType: 'public_holiday' }, 25: { holidayText: 'Paid Vacation' } })

    expect(filler.fill(same, defaults)).toMatchObject({ filled: 21, holidays: 2 })
    expect([times(24), times(25)]).toEqual([BLANK, BLANK])

    expect(filler.fill(same, { ...defaults, skipHolidays: false })).toMatchObject({ filled: 2, holidays: 0 })
    expect([times(24), times(25)]).toEqual([FILLED, FILLED])
  })

  it('keeps existing times and only fills the blanks around them', () => {
    const filler = open({
      1: { clockIn: '08:57', clockOut: '18:02', breakTime: '01:00' },
      2: { clockIn: '08:57' },
    })

    expect(filler.fill(same, defaults)).toMatchObject({ filled: 22, kept: 1 })
    expect(times(1)).toEqual(['08:57', '18:02', '01:00'])
    expect(times(2)).toEqual(['08:57', '18:00', '01:00'])
  })

  it('replaces existing times when told to', () => {
    const filler = open({ 1: { clockIn: '08:57', clockOut: '18:02', breakTime: '00:45' } })

    expect(filler.fill(same, { ...defaults, keepExisting: false })).toMatchObject({ filled: 23, kept: 0 })
    expect(times(1)).toEqual(FILLED)
  })

  it('leaves a day alone when the new times do not fit with the existing ones', () => {
    const filler = open({ 1: { clockIn: '19:30' }, 2: { clockOut: '08:30' }, 3: { breakTime: '09:00' } })

    expect(filler.fill(same, defaults)).toMatchObject({ filled: 20, kept: 3 })
    expect([times(1), times(2), times(3)]).toEqual([
      ['19:30', '', ''],
      ['', '08:30', ''],
      ['', '', '09:00'],
    ])
  })

  it('leaves the break cells alone when the break is blank', () => {
    open({ 1: { breakTime: '00:45' } }).fill({ ...same, breakTime: null }, { ...defaults, keepExisting: false })

    expect(times(1)).toEqual(['09:00', '18:00', '00:45'])
    expect(times(2)).toEqual(['09:00', '18:00', ''])
  })

  it('never writes to a read-only cell, which Jobcan uses for business trips', () => {
    const filler = open({ 1: { clockIn: '09:30', clockOut: '17:30' } })
    field('start', 1).readOnly = true
    field('end', 1).readOnly = true

    filler.fill(same, { ...defaults, keepExisting: false })
    expect(times(1)).toEqual(['09:30', '17:30', '01:00'])
  })

  it("runs Jobcan's change handler for each cell, once the whole row is in place", () => {
    const seen: string[][] = []
    cellBlur.mockImplementation((input: HTMLInputElement) => {
      if (input.id.endsWith(String(rowId(2026, 12, 1)))) seen.push([input.id.split('_')[0]!, ...times(1)])
    })
    open().fill(same, defaults)

    expect(cellBlur).toHaveBeenCalledTimes(23 * 3)
    expect(seen).toEqual([
      ['start', ...FILLED],
      ['end', ...FILLED],
      ['rest', ...FILLED],
    ])
  })
})
