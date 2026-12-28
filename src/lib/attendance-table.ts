import { weekdayInJapan } from './time'

/**
 * Everything that depends on Jobcan's markup lives in this file.
 *
 * Each day is a `<tr id="tr_line_of_{id}">` whose fields end in the same ID,
 * for example `start_{id}`. The ID is midnight in Japan, in Unix seconds.
 */

export type Day = {
  id: number
  clockIn: HTMLInputElement
  clockOut: HTMLInputElement
  breakTime: HTMLInputElement
  isWeekend: boolean
  isEditable: boolean
  hasHolidayType: boolean
}

export function readDays(page: ParentNode): Day[] {
  const days: Day[] = []

  for (const row of page.querySelectorAll('tr[id^="tr_line_of_"]')) {
    const id = Number(row.id.slice('tr_line_of_'.length))
    const input = (name: string) => row.querySelector<HTMLInputElement>(`input[id="${name}_${id}"]`)

    const clockIn = input('start')
    const clockOut = input('end')
    const breakTime = input('rest')
    if (!clockIn || !clockOut || !breakTime) continue

    days.push({
      id,
      clockIn,
      clockOut,
      breakTime,
      isWeekend: [0, 6].includes(weekdayInJapan(id)),
      isEditable: isEditable(row, id),
      hasHolidayType: hasHolidayType(row, id),
    })
  }

  return days
}

/** Jobcan's "Save" only sends rows that show "Send Request", so other rows are not worth filling. */
function isEditable(row: Element, id: number): boolean {
  const sendRequest = row.querySelector(`[id="apply_button_${id}"]`)
  return sendRequest !== null && sendRequest.closest('.d-none') === null
}

function hasHolidayType(row: Element, id: number): boolean {
  const field = row.querySelector<HTMLInputElement | HTMLSelectElement>(`[id="holiday_${id}"]`)
  if (!field) return false
  if (field.value === 'public_holiday' || field.value === 'legal_holiday') return true

  // Any other type can only be recognised by its text. In a dropdown, the text is just the list of options.
  return !field.matches('select') && field.closest('td')?.textContent?.trim() !== ''
}
