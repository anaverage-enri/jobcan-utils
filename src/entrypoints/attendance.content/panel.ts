import type { createFiller, FillSummary } from '@/lib/fill'
import { timesForDay, toSchedule, type FieldErrors, type Schedule } from '@/lib/schedule'
import type { Settings } from '@/lib/settings'
import { formatTime, parseTime } from '@/lib/time'

const TIME_FIELDS = ['clockIn', 'clockOut', 'breakTime'] as const
const TEXT_FIELDS = [...TIME_FIELDS, 'range'] as const
const CHECKBOXES = ['keepExisting', 'skipHolidays'] as const

export function mountPanel(
  container: HTMLElement,
  filler: ReturnType<typeof createFiller>,
  initial: Settings,
  save: (settings: Settings) => void,
  unsavedDays: number,
): void {
  render(container)

  const form = container.querySelector('form')!
  const status = container.querySelector<HTMLElement>('#status')!
  const undoButton = container.querySelector<HTMLButtonElement>('.undo')!
  const input = (name: string) => form.querySelector<HTMLInputElement>(`input[name="${name}"]`)!

  form.querySelector<HTMLInputElement>(`input[value="${initial.mode}"]`)!.checked = true
  for (const name of TEXT_FIELDS) input(name).value = initial[name]
  for (const name of CHECKBOXES) input(name).checked = initial[name]
  refresh()

  if (unsavedDays > 0) {
    status.textContent = `${days(unsavedDays)} ${unsavedDays === 1 ? 'has' : 'have'} times that aren't saved yet. Press Save to keep them.`
  }

  form.addEventListener('change', () => {
    for (const name of TIME_FIELDS) {
      const time = parseTime(input(name).value)
      if (time !== null) input(name).value = formatTime(time)
    }
    refresh()

    const settings = read()
    if ('schedule' in toSchedule(settings)) save(settings)
  })

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const settings = read()
    const result = toSchedule(settings)

    if ('errors' in result) {
      showErrors(result.errors)
      return
    }

    const summary = filler.fill(result.schedule, settings)
    undoButton.hidden = summary.filled === 0
    status.textContent = describe(summary)
  })

  undoButton.addEventListener('click', () => {
    filler.undo()
    undoButton.hidden = true
    status.textContent = 'Undone. The table is back to how it was.'
    form.querySelector('button')!.focus()
  })

  function read(): Settings {
    return {
      mode: form.querySelector<HTMLInputElement>('input[value="vary"]')!.checked ? 'vary' : 'same',
      clockIn: input('clockIn').value,
      clockOut: input('clockOut').value,
      breakTime: input('breakTime').value,
      range: input('range').value,
      keepExisting: input('keepExisting').checked,
      skipHolidays: input('skipHolidays').checked,
    }
  }

  function refresh(): void {
    const settings = read()
    const result = toSchedule(settings)

    form.dataset.mode = settings.mode
    showErrors({})
    status.textContent = 'schedule' in result ? preview(result.schedule) : ''
  }

  function showErrors(errors: FieldErrors): void {
    const invalid = TEXT_FIELDS.filter((name) => errors[name])
    for (const name of TEXT_FIELDS) input(name).setAttribute('aria-invalid', String(invalid.includes(name)))

    status.classList.toggle('error', invalid.length > 0)
    status.textContent = [...new Set(invalid.map((name) => errors[name]))].join(' ')
    if (invalid[0]) input(invalid[0]).focus()
  }
}

/** What Fill is about to do, so the range is clear before anything is written. */
function preview(schedule: Schedule): string {
  if (schedule.range === 0) return 'Fills Monday to Friday. Nothing is saved until you press Save.'

  const earliest = timesForDay(schedule, () => 0)
  const latest = timesForDay(schedule, () => 0.999999)
  return `Each day gets a clock-in from ${earliest.clockIn} to ${latest.clockIn} and a clock-out from ${earliest.clockOut} to ${latest.clockOut}.`
}

function describe({ filled, kept, holidays, notEditable }: FillSummary): string {
  const leftAlone = [
    holidays && `${holidays} with a Holiday Type`,
    kept && `${kept} with times already entered`,
    notEditable && `${notEditable} that can't be edited`,
  ].filter(Boolean)

  return [
    filled === 0 ? 'No days to fill.' : `Filled ${days(filled)}.`,
    leftAlone.length > 0 && `Left alone: ${leftAlone.join(', ')}.`,
    filled > 0 && 'Check the table, then press Save.',
  ]
    .filter(Boolean)
    .join(' ')
}

function days(count: number): string {
  return `${count} ${count === 1 ? 'day' : 'days'}`
}

function render(container: HTMLElement): void {
  container.innerHTML = `
  <form class="panel" novalidate aria-label="Jobcan Utils">
    <header>
      <fieldset class="modes">
        <legend class="visually-hidden">Times to fill in</legend>
        <label><input type="radio" name="mode" value="same"><span>Same times every day</span></label>
        <label><input type="radio" name="mode" value="vary"><span>Vary times</span></label>
      </fieldset>
      <span class="brand">Jobcan Utils</span>
    </header>

    <div class="row">
      <label class="field">Clock-in<input name="clockIn" inputmode="numeric" autocomplete="off" maxlength="5" aria-describedby="status"></label>
      <label class="field">Clock-out<input name="clockOut" inputmode="numeric" autocomplete="off" maxlength="5" aria-describedby="status"></label>
      <label class="field">Break<input name="breakTime" inputmode="numeric" autocomplete="off" maxlength="5" aria-describedby="status"></label>
      <label class="field range">Vary by<span class="unit">±<input name="range" type="number" min="0" max="999" autocomplete="off" aria-describedby="status">min</span></label>
      <div class="actions">
        <button type="submit">Fill weekdays</button>
        <button type="button" class="undo" hidden>Undo</button>
      </div>
    </div>

    <div class="row options">
      <label><input type="checkbox" name="keepExisting">Keep times already entered</label>
      <label><input type="checkbox" name="skipHolidays">Skip days with a Holiday Type</label>
    </div>

    <p id="status" role="status"></p>
  </form>
`
}
