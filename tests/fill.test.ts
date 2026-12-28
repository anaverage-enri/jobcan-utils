// @vitest-environment jsdom
/// <reference types="vitest/jsdom" />
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { announceUnsavedTimes, createFiller, type FillOptions } from '../src/lib/fill'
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

    expect(filler.fill(same, { ...defaults, skipHolidays: false })).toMatchObject({ filled: 23, holidays: 0 })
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

  it.each([
    ['read-only', (input: HTMLInputElement) => (input.readOnly = true)],
    ['disabled', (input: HTMLInputElement) => (input.disabled = true)],
    ['hidden', (input: HTMLInputElement) => (input.type = 'hidden')],
  ])('never writes to a %s cell, because nobody could type there', (_, lock) => {
    const filler = open({ 1: { clockIn: '09:30', clockOut: '17:30' } })
    lock(field('start', 1))
    lock(field('end', 1))
    lock(field('rest', 2))

    filler.fill(same, { ...defaults, keepExisting: false })
    expect(times(1)).toEqual(['09:30', '17:30', '01:00'])
    expect(times(2)).toEqual(['09:00', '18:00', ''])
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

describe('filling again', () => {
  it('replaces what it filled before', () => {
    const filler = open()
    filler.fill(same, defaults)

    expect(filler.fill({ ...same, clockIn: 600, breakTime: null }, defaults)).toMatchObject({ filled: 23, kept: 0 })
    expect(times(1)).toEqual(['10:00', '18:00', ''])
  })

  it('clears days that the new settings leave out', () => {
    const filler = open({ 24: { holidayType: 'public_holiday' } })
    filler.fill(same, { ...defaults, skipHolidays: false })
    filler.fill(same, defaults)

    expect(times(24)).toEqual(BLANK)
  })

  it('keeps a cell that was edited by hand after the first fill', () => {
    const filler = open()
    filler.fill(same, defaults)
    field('start', 1).value = '10:15'

    filler.fill(same, defaults)
    expect(times(1)).toEqual(['10:15', '18:00', '01:00'])
  })
})

describe('undo', () => {
  it('puts back what was there before the first fill', () => {
    const filler = open({ 1: { clockIn: '08:57', clockOut: '18:02', breakTime: '00:45' } })
    filler.fill(varied, { ...defaults, keepExisting: false })
    filler.fill(varied, { ...defaults, keepExisting: false })
    filler.undo()

    expect(times(1)).toEqual(['08:57', '18:02', '00:45'])
    expect(times(2)).toEqual(BLANK)
  })

  it('leaves a cell alone that was edited by hand since', () => {
    const filler = open()
    filler.fill(same, defaults)
    field('end', 2).value = '20:00'
    filler.undo()

    expect(times(2)).toEqual(['', '20:00', ''])
  })

  it('leaves a day alone once its request is sent, and so does filling again', () => {
    const filler = open()
    filler.fill(same, defaults)

    // What Jobcan does to a row after "Send Request".
    const row = document.getElementById(`tr_line_of_${rowId(2026, 12, 1)}`)!
    row.querySelectorAll('.editable, .td_unapplied').forEach((element) => element.classList.add('d-none'))

    filler.fill({ ...same, clockIn: 600 }, defaults)
    expect(times(1)).toEqual(FILLED)
    filler.undo()
    expect(times(1)).toEqual(FILLED)
    expect(times(2)).toEqual(BLANK)
  })

  it('tells Jobcan about the restored cells', () => {
    const filler = open()
    filler.fill(same, defaults)
    cellBlur.mockClear()
    filler.undo()

    expect(cellBlur).toHaveBeenCalledTimes(23 * 3)
  })
})

it('tints the cells it filled until they are undone', () => {
  const filler = open({ 1: { clockIn: '08:57' } })
  const tinted = () => document.querySelectorAll('input[style*="background-color"]').length

  filler.fill(same, defaults)
  expect(tinted()).toBe(23 * 3 - 1)
  expect(field('start', 1).style.backgroundColor).toBe('')

  filler.undo()
  expect([...document.querySelectorAll('input')].every((input) => input.style.backgroundColor === '')).toBe(true)
})

describe('announceUnsavedTimes', () => {
  it('tells Jobcan about times that differ from what it sent, and counts their days', () => {
    open({ 1: { clockIn: '08:57' }, 2: { clockIn: '08:57' }, 3: { requested: true } })
    field('start', 2).value = '09:30'
    field('end', 2).value = '18:00'
    field('rest', 4).value = '01:00'
    field('start', 3).value = '09:30'

    expect(announceUnsavedTimes(document)).toBe(2)
    expect(cellBlur.mock.calls.map(([input]) => input.id)).toEqual([
      `start_${rowId(2026, 12, 2)}`,
      `end_${rowId(2026, 12, 2)}`,
      `rest_${rowId(2026, 12, 4)}`,
    ])
  })
})
