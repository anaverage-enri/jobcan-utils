// @vitest-environment jsdom
/// <reference types="vitest/jsdom" />
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountPanel } from '../src/entrypoints/attendance.content/panel'
import { createFiller } from '../src/lib/fill'
import { defaultSettings, type Settings } from '../src/lib/settings'
import { attendanceForm, rowId, type FixtureDay } from './fixtures/attendance-form'

const save = vi.fn<(settings: Settings) => void>()

beforeEach(() => {
  save.mockReset()
  Object.assign(jsdom.window, { cellBlur: () => {} })
})

function open(settings: Partial<Settings> = {}, days?: Record<number, FixtureDay>, unsavedDays = 0) {
  document.body.innerHTML = `<div id="panel"></div>${attendanceForm(2026, 12, days)}`
  const panel = document.getElementById('panel')!
  mountPanel(panel, createFiller(document), { ...defaultSettings, ...settings }, save, unsavedDays)

  const input = (name: string) => panel.querySelector<HTMLInputElement>(`input[name="${name}"]`)!
  return {
    input,
    status: () => panel.querySelector('#status')!.textContent,
    undo: panel.querySelector<HTMLButtonElement>('.undo')!,
    fill: () => panel.querySelector<HTMLButtonElement>('button[type="submit"]')!.click(),
    choose: (mode: string) => panel.querySelector<HTMLInputElement>(`input[value="${mode}"]`)!.click(),
    type(name: string, value: string) {
      input(name).value = value
      input(name).dispatchEvent(new Event('change', { bubbles: true }))
    },
  }
}

const times = (day: number) =>
  ['start', 'end', 'rest'].map(
    (name) => (document.getElementById(`${name}_${rowId(2026, 12, day)}`) as HTMLInputElement).value,
  )

describe('settings', () => {
  it('opens with the remembered values', () => {
    const { input } = open({ mode: 'vary', clockIn: '08:30', range: '5', keepExisting: false })

    expect(input('clockIn').value).toBe('08:30')
    expect(input('range').value).toBe('5')
    expect(input('keepExisting').checked).toBe(false)
    expect(input('skipHolidays').checked).toBe(true)
    expect(document.querySelector('form.panel')!.getAttribute('data-mode')).toBe('vary')
  })

  it('tidies up a typed time and remembers it', () => {
    const { input, type } = open()
    type('clockIn', '830')

    expect(input('clockIn').value).toBe('08:30')
    expect(save).toHaveBeenLastCalledWith({ ...defaultSettings, clockIn: '08:30' })
  })

  it('does not remember values that cannot work', () => {
    open().type('clockOut', 'late')
    expect(save).not.toHaveBeenCalled()
  })

  it.each([
    [1, "1 day has times that aren't saved yet. Press Save to keep them."],
    [23, "23 days have times that aren't saved yet. Press Save to keep them."],
  ])('points out %i unsaved days', (unsavedDays, message) => {
    expect(open({}, {}, unsavedDays).status()).toBe(message)
  })

  it('shows what varying will do before anything is filled', () => {
    const { choose, status } = open()
    expect(status()).toContain('Monday to Friday')

    choose('vary')
    expect(status()).toBe('Each day gets a clock-in from 08:50 to 09:10 and a clock-out from 17:50 to 18:10.')
    expect(times(1)).toEqual(['', '', ''])
  })
})

describe('filling', () => {
  it('fills the table and says what was left alone', () => {
    const { fill, status } = open(
      {},
      {
        1: { requested: true },
        2: { clockIn: '08:57', clockOut: '18:02', breakTime: '01:00' },
        24: { holidayType: 'public_holiday' },
      },
    )
    fill()

    expect(times(3)).toEqual(['09:00', '18:00', '01:00'])
    expect(status()).toBe(
      "Filled 20 days. Left alone: 1 with a Holiday Type, 1 with times already entered, 1 that can't be edited. Check the table, then press Save.",
    )
  })

  it('says so when there is nothing to fill', () => {
    const everyDay = Object.fromEntries(Array.from({ length: 31 }, (_, i) => [i + 1, { requested: true }]))
    const { fill, status, undo } = open({}, everyDay)
    fill()

    expect(status()).toBe("No days to fill. Left alone: 23 that can't be edited.")
    expect(undo.hidden).toBe(true)
  })

  it('points at the field to fix and fills nothing', () => {
    const { input, type, fill, status } = open()
    type('clockOut', '08:30')
    fill()

    expect(status()).toBe('Clock-out has to be later than clock-in.')
    expect(input('clockOut').getAttribute('aria-invalid')).toBe('true')
    expect(input('clockIn').getAttribute('aria-invalid')).toBe('false')
    expect(document.activeElement).toBe(input('clockOut'))
    expect(times(1)).toEqual(['', '', ''])

    type('clockOut', '18:00')
    expect(input('clockOut').getAttribute('aria-invalid')).toBe('false')
  })

  it('offers undo only while there is something to undo', () => {
    const { fill, undo, status } = open()
    expect(undo.hidden).toBe(true)

    fill()
    expect(undo.hidden).toBe(false)

    undo.click()
    expect(times(1)).toEqual(['', '', ''])
    expect(undo.hidden).toBe(true)
    expect(status()).toContain('Undone')
  })
})
