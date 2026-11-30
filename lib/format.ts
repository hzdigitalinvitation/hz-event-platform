export function parseTime(value: string): { h: number; m: number } | null {
  const v = (value ?? '').trim().toLowerCase().replace(/\./g, '')
  if (!v) return null
  const ap = v.match(/(am|pm)\s*$/)?.[1]
  const digits = v.replace(/(am|pm)\s*$/, '').trim()
  let h: number
  let m = 0
  const colon = digits.match(/^(\d{1,2}):(\d{2})$/)
  if (colon) { h = Number(colon[1]); m = Number(colon[2]) }
  else if (/^\d{3,4}$/.test(digits)) { h = Number(digits.slice(0, -2)); m = Number(digits.slice(-2)) }
  else if (/^\d{1,2}$/.test(digits)) { h = Number(digits) }
  else return null
  if (m > 59 || h > 24) return null
  if (ap === 'pm' && h < 12) h += 12
  if (ap === 'am' && h === 12) h = 0
  if (h === 24) h = 0
  return { h, m }
}

/** "900" -> "9:00 AM", "21:00" -> "9:00 PM", "6:00 pm" -> "6:00 PM". Unknown text is returned unchanged. */
export function formatTime(value: string): string {
  const t = parseTime(value)
  if (!t) return value ?? ''
  return `${t.h % 12 || 12}:${String(t.m).padStart(2, '0')} ${t.h >= 12 ? 'PM' : 'AM'}`
}
