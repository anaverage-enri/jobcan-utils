const JAPAN_UTC_OFFSET_SECONDS = 9 * 60 * 60
const MAX_HOURS = 47

/**
 * Reads a 24-hour time such as "9:00", "0900" or "9" as minutes after midnight.
 * Hours past 23 mean the next day, which is how Jobcan writes night shifts ("25:30").
 */
export function parseTime(text: string): number | null {
  // NFKC turns the full-width digits a Japanese keyboard types into plain ones.
  const match = /^(\d{1,2})(?::?(\d{2}))?$/.exec(text.normalize('NFKC').trim())
  if (!match) return null

  const hours = Number(match[1])
  const minutes = Number(match[2] ?? 0)
  if (hours > MAX_HOURS || minutes > 59) return null

  return hours * 60 + minutes
}

export function formatTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

/**
 * Weekday (0 = Sunday) of one of Jobcan's row timestamps.
 *
 * Jobcan stamps each row with midnight in Japan. `Date#getDay()` would use the
 * browser's own time zone, and anywhere west of Japan that is still the day before.
 */
export function weekdayInJapan(unixSeconds: number): number {
  return new Date((unixSeconds + JAPAN_UTC_OFFSET_SECONDS) * 1000).getUTCDay()
}
