/// <reference types="node" />
import { resolve } from 'node:path'
import puppeteer, { type Browser, type Page } from 'puppeteer'
import { attendanceForm, type FixtureDay } from '../fixtures/attendance-form'

export const EDIT_ATTENDANCE = 'https://ssl.jobcan.jp/employee/attendance/edit'

/** Starts a real browser with the built extension, set to a time zone where Jobcan's rows look a day early. */
export async function launchWithExtension(name: 'chrome' | 'firefox'): Promise<Browser> {
  const browser = await puppeteer.launch({
    browser: name,
    enableExtensions: true,
    env: { ...process.env, TZ: 'Asia/Ho_Chi_Minh' },
    // Chrome's sandbox isn't available on GitHub's runners.
    args: name === 'chrome' && process.env.CI ? ['--no-sandbox'] : [],
  })

  try {
    await browser.installExtension(resolve(name === 'chrome' ? '.output/chrome-mv3' : '.output/firefox-mv2'))
  } catch (error) {
    await browser.close()
    throw error
  }
  return browser
}

/** Opens a made-up page at Jobcan's address. Nothing is requested from the real site. */
export async function openPage(
  browser: Browser,
  options: { url?: string; days?: Record<number, FixtureDay>; holdImage?: Promise<void> } = {},
): Promise<Page> {
  const page = await browser.newPage()
  await page.setRequestInterception(true)

  page.on('request', async (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.startsWith('/employee/')) {
      await request.respond({ contentType: 'text/html; charset=utf-8', body: attendancePage(options.days) })
    } else {
      if (pathname === '/last-to-load.png') await options.holdImage
      await request.respond({ status: 404, body: '' })
    }
  })

  await page.goto(options.url ?? EDIT_ATTENDANCE, { waitUntil: options.holdImage ? 'domcontentloaded' : 'load' })
  return page
}

function attendancePage(days?: Record<number, FixtureDay>): string {
  return `<!doctype html>
    <html lang="en">
      <head>
        <title>Edit Attendance</title>
        <style>.d-none { display: none }</style>
      </head>
      <body>
        <div id="search-result">${attendanceForm(2026, 12, days)}</div>
        <img src="/last-to-load.png" alt="">
        <script>
          // The parts of Jobcan's script that matter here: a changed cell marks its row, and loading clears the marks.
          function cellBlur(input) {
            document.getElementById('changed_' + input.id.split('_')[1]).value = 1
          }
          window.addEventListener('load', () => {
            for (const mark of document.querySelectorAll('[id^="changed_"]')) mark.value = 0
          })
        </script>
      </body>
    </html>`
}
