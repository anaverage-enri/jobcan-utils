/**
 * Builds the form from Jobcan's Edit Attendance page: the same markup as the real one, with made-up data.
 */
export type FixtureDay = {
  clockIn?: string
  clockOut?: string
  breakTime?: string
  /** The values Jobcan's own script checks for. */
  holidayType?: 'public_holiday' | 'legal_holiday'
  /** Whatever is printed in the Holiday Type column. */
  holidayText?: string
  /** A request was sent, so the row shows "Cancel" instead of "Send Request". */
  requested?: boolean
}

const JAPAN_UTC_OFFSET_SECONDS = 9 * 60 * 60

/** Jobcan's ID for a row: midnight in Japan, in Unix seconds. */
export function rowId(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day) / 1000 - JAPAN_UTC_OFFSET_SECONDS
}

export function attendanceForm(year: number, month: number, days: Record<number, FixtureDay> = {}): string {
  const dayCount = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const rows = Array.from({ length: dayCount }, (_, i) => row(year, month, i + 1, days[i + 1] ?? {})).join('')
  const save = '<div class="ml-1 btn jbc-btn-primary" onclick="save_allday()">Save</div>'

  return `<form class="card jbc-card-bordered" name="edit1" action="/employee/attendance/save" method="post"><input type="hidden" name="token" value="fixture"><div class="card-header jbc-card-header d-flex justify-content-between"><div></div><div>${save}</div></div><div class="card-body"><div class="table-responsive"><table class="table jbc-table jbc-table-bordered jbc-table-hover"><thead><tr class="jbc-table-header"><th scope="col">Date</th><th scope="col">Holiday<br>Type</th><th scope="col">Clock-in/-out<br>Place</th><th scope="col">Shifts</th><th scope="col">Clock-in<br>Time</th><th scope="col">Clock-out<br>Time</th><th scope="col">Break<br>Time</th><th scope="col" class="d-none">Working<br>Hours</th><th scope="col" class="d-none">Overtime</th><th scope="col" class="d-none">Night<br>Shift</th><th scope="col" class="d-none">Go StraightNo Return</th><th scope="col">Notes</th><th scope="col">&nbsp;</th></tr></thead><tbody class="text-center">${rows}<tr class="d-none"><th scope="row">Total</th><td class="align-middle"><div id="holiday_sum"></div></td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td class="align-middle"><div id="rest_sum"></div></td><td class="align-middle"><div id="workstr_sum">00:00</div></td><td class="align-middle"><div id="overstr_sum">00:00</div></td><td class="align-middle"><div id="nightstr_sum">00:00</div></td><td class="d-none">&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr></tbody></table></div></div><div class="card-footer jbc-card-footer text-right">${save}</div></form>`
}

function row(year: number, month: number, day: number, state: FixtureDay): string {
  const id = rowId(year, month, day)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  const weekend = weekday === 0 || weekday === 6
  const [shiftStart, shiftEnd] = weekend || state.holidayType ? ['', ''] : ['09:00', '18:00']

  const label = ['<font color="red">Sun</font>', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', '<font color="blue">Sat</font>'][weekday]
  const date = [month, day].map((part) => String(part).padStart(2, '0')).join('/')

  const whenEditable = state.requested ? 'd-none' : ''
  const whenRequested = state.requested ? '' : 'd-none'
  const cell = (name: string, text: string, field: string, hidden = '') =>
    `<td class="align-middle ${hidden}"><div id="uneditable_${name}" class="uneditable ${whenRequested}">${text}</div><div id="editable_${name}" class="editable ${whenEditable}">${field}</div></td>`
  const timeInput = (name: string, field: string, value: string, maxLength: number, style = 'm-auto') =>
    `<input type="text" class="form-control form-control-sm ${style} jbc-form-control form-type-time" id="${name}_${id}" name="${field}[${id}]" onchange="cellBlur(this); return false;" onkeypress="return moveCursor(event, this);" maxlength="${maxLength}" value="${value}">`
  const hidden = (name: string, value: string) =>
    `<input type="hidden" id="${name}_${id}" name="${name}[${id}]" value="${value}">`

  const { clockIn = '', clockOut = '', breakTime = '', holidayType = '', holidayText = '' } = state

  return `<tr id="tr_line_of_${id}"><input type="hidden" id="apply" name="apply" value="0"><input type="hidden" name="year" value="${year}"><input type="hidden" name="month" value="${month}"><td class="align-middle border-left-0">${date}<br>(${label})</td><input type="hidden" id="line_no_of_${id}" value="${day}"><input type="hidden" id="unixtime_of_${day}" value="${id}">${[
    cell('holiday', holidayText, holidayText + hidden('holiday', holidayType)),
    cell('group', 'Example Office', `<select class="jbc-form-control w-auto form-type-select custom-select custom-select-sm" id="group_${id}" name="group[${id}]" onchange="$('#changed_${id}').val(1); return false;"><option value="1" selected="">Example Office</option></select>`),
    cell('shift', `${shiftStart}～${shiftEnd}`, timeInput('shiftstart', 'shift_start', shiftStart, 5, 'd-inline-block') + '～' + timeInput('shiftend', 'shift_end', shiftEnd, 5, 'd-inline-block')),
    cell('start', clockIn, timeInput('start', 'start', clockIn, 6)),
    cell('end', clockOut, timeInput('end', 'end', clockOut, 6)),
    cell('rest', breakTime, timeInput('rest', 'rest', breakTime, 5)),
  ].join('')}<td class="align-middle d-none"><div id="workstr_${id}"></div></td><td class="align-middle d-none"><div id="overstr_${id}"></div></td><td class="align-middle d-none"><div id="nightstr_${id}"></div></td>${cell('biztrp', '', `<select class="jbc-form-control w-auto form-type-select custom-select custom-select-sm" name="biztrp[${id}]" onchange="bizTrpChange(this)" id="biztrp_${id}"><option value="" selected="">-</option><option value="trip">Business Trip</option></select>`, 'd-none')}${cell('memo', '', `<textarea class="form-control form-control-sm jbc-form-control form-type-textarea" id="memo_${id}" name="memo[${id}]" onchange="$('#changed_${id}').val(1); return false;" onkeypress="return moveCursor(event, this);" maxlength="128"></textarea>`)}${hidden('unpublicated', '0')}${hidden('changed', '0')}${hidden('clicked', '')}${hidden('approved', state.requested ? '0' : '-1')}<td class="align-middle td_unapplied border-right-0 text-nowrap ${whenEditable}"><div class="btn jbc-btn-secondary" id="apply_button_${id}" onclick="save_apply_day(${id}, '');">Send Request</div></td><td class="align-middle td_approved border-right-0 text-nowrap ${whenRequested}"><div class="ml-1 btn jbc-btn-danger" id="reject_button_${id}" onclick="save_cancel_day(${id}, '');">Cancel</div></td></tr>`
}
