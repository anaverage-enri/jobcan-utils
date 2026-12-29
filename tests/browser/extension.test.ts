/// <reference types="node" />
import type { Browser, Page } from 'puppeteer'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { rowId } from '../fixtures/attendance-form'
import { launchWithExtension, openPage } from './harness'

const WEEKENDS = [5, 6, 12, 13, 19, 20, 26, 27]
const inPanel = (selector: string) => `jobcan-utils-panel >>> ${selector}`

let browser: Browser
beforeAll(async () => {
  browser = await launchWithExtension(process.env.BROWSER as 'chrome' | 'firefox')
})
afterAll(() => browser?.close())
afterEach(async () => {
  for (const page of (await browser.pages()).slice(1)) await page.close()
})

/** The three times of each day, plus whether the page's own script marked the row as changed. */
async function readTable(page: Page) {
  const ids = Array.from({ length: 31 }, (_, i) => rowId(2026, 12, i + 1))
  const rows = await page.evaluate((ids) => {
    const value = (id: string) => (document.getElementById(id) as HTMLInputElement).value
    return ids.map((id) => ['start', 'end', 'rest', 'changed'].map((name) => value(`${name}_${id}`)))
  }, ids)
  return (day: number) => rows[day - 1]!
}

async function enter(page: Page, mode: 'same' | 'vary', fields: Record<string, string>) {
  await page.waitForSelector(inPanel('form'))
  await page.click(inPanel(`input[value="${mode}"] + span`))
  for (const [name, value] of Object.entries(fields)) {
    await page.click(inPanel(`input[name="${name}"]`), { count: 3 })
    await page.type(inPanel(`input[name="${name}"]`), value)
  }
}

const fill = (page: Page) => page.click(inPanel('button[type="submit"]'))
const status = (page: Page) => page.$eval(inPanel('#status'), (element) => element.textContent)

it('fills the right weekdays, and the page itself notices each change', async () => {
  const page = await openPage(browser, {
    days: {
      1: { requested: true },
      2: { clockIn: '08:57', clockOut: '18:02', breakTime: '01:00' },
      24: { holidayType: 'public_holiday' },
    },
  })
  expect(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toMatch(/Ho_Chi_Minh|Saigon/)

  await enter(page, 'same', { clockIn: '0930', clockOut: '18:30', breakTime: '1:00' })
  await fill(page)

  const row = await readTable(page)
  for (let day = 3; day <= 31; day++) {
    const blank = WEEKENDS.includes(day) || day === 24
    expect(row(day), `12/${day}`).toEqual(blank ? ['', '', '', '0'] : ['09:30', '18:30', '01:00', '1'])
  }
  expect(row(1)).toEqual(['', '', '', '0'])
  expect(row(2)).toEqual(['08:57', '18:02', '01:00', '0'])
  expect(await status(page)).toContain('Filled 20 days.')
})

it('varies clock-in and clock-out within the range, and can undo it', async () => {
  const page = await openPage(browser)
  await enter(page, 'vary', { clockIn: '09:00', clockOut: '18:00', breakTime: '01:00', range: '15' })
  await fill(page)

  const row = await readTable(page)
  const days = Array.from({ length: 31 }, (_, i) => i + 1).filter((day) => !WEEKENDS.includes(day))
  for (const [clockIn, clockOut, breakTime] of days.map(row)) {
    expect(clockIn! >= '08:45' && clockIn! <= '09:15', clockIn).toBe(true)
    expect(clockOut! >= '17:45' && clockOut! <= '18:15', clockOut).toBe(true)
    expect(breakTime).toBe('01:00')
  }
  expect(new Set(days.map((day) => row(day)[0])).size).toBeGreaterThan(1)

  await page.click(inPanel('.undo'))
  expect((await readTable(page))(1).slice(0, 3)).toEqual(['', '', ''])
})

it('remembers the last values for the next visit', async () => {
  const values = { clockIn: '07:45', clockOut: '16:45', breakTime: '00:45', range: '5' }
  const page = await openPage(browser)
  await enter(page, 'vary', values)
  await fill(page)

  // Saving takes a moment, so this page stays open while a second one checks what was remembered.
  const nextVisit = await openPage(browser)
  await vi.waitFor(
    async () => {
      await nextVisit.reload()
      const form = await nextVisit.waitForSelector(inPanel('form'))
      const remembered = await form!.evaluate((form) => Object.fromEntries(new FormData(form as HTMLFormElement)))
      expect(remembered).toMatchObject({ mode: 'vary', ...values })
    },
    { timeout: 10_000 },
  )
})

it('never shows unsaved times that Jobcan would leave out when saving', async () => {
  const page = await openPage(browser)
  await enter(page, 'same', { clockIn: '09:00', clockOut: '18:00', breakTime: '01:00' })
  await fill(page)
  await page.reload()
  await page.waitForSelector(inPanel('form'))

  // Firefox puts the times back after a reload, Chrome starts with a blank table. Either is fine if the marks agree.
  const row = await readTable(page)
  const [clockIn, , , changed] = row(1)
  expect(changed).toBe(clockIn === '' ? '0' : '1')
  if (clockIn !== '') expect(await status(page)).toContain("23 days have times that aren't saved yet.")
})

it('waits for the page to finish loading, because that clears the marks', async () => {
  let release = () => {}
  const page = await openPage(browser, { holdImage: new Promise((resolve) => (release = resolve)) })

  await new Promise((resolve) => setTimeout(resolve, 500))
  expect(await page.$('jobcan-utils-panel')).toBeNull()

  release()
  await page.waitForSelector(inPanel('form'))
})

it('stays off every other Jobcan page', async () => {
  const page = await openPage(browser, { url: 'https://ssl.jobcan.jp/employee/attendance' })

  await new Promise((resolve) => setTimeout(resolve, 500))
  expect(await page.$('jobcan-utils-panel')).toBeNull()
})
