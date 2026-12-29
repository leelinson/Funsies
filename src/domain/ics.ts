import type { Section, Term, University } from './types'
import { firstDate } from './timetable'

const DAY_MS = 86_400_000
const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']
const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
/** Lines are limited to 75 octets, not characters. */
const fold = (line: string) => {
  let [out, size] = ['', 0]
  for (const ch of line) {
    const bytes = new TextEncoder().encode(ch).length
    if (size + bytes > 75) [out, size] = [`${out}\r\n `, 1]
    out += ch
    size += bytes
  }
  return out
}
const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '')
const hm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}${String(min % 60).padStart(2, '0')}00`

// Toronto and New York share the same clock changes.
const zone = (tz: string) => `BEGIN:VTIMEZONE
TZID:${tz}
BEGIN:DAYLIGHT
TZOFFSETFROM:-0500
TZOFFSETTO:-0400
TZNAME:EDT
DTSTART:20070311T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:-0400
TZOFFSETTO:-0500
TZNAME:EST
DTSTART:20071104T020000
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
END:STANDARD
END:VTIMEZONE`.split('\n')

/** shortcut: does not skip holidays or reading week, add exceptions when verified term calendars exist. */
export function toICS(uni: University, terms: Term[], sections: Section[], stamp: Date): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pathway//Timetable//EN', ...zone(uni.timeZone)]
  for (const s of sections) {
    if (!Array.isArray(s.meetings)) continue
    const term = terms.find((t) => t.id === s.term)!
    const room = s.place && uni.places.find((p) => p.id === s.place)?.name
    s.meetings.forEach((m, i) => {
      const first = firstDate(m.day, m.weeks, Date.parse(s.from ?? term.start))
      const last = Date.parse(s.to ?? term.end)
      if (first > last) return
      // UNTIL is in UTC, so end a day late: late-evening classes fall on the next UTC day.
      const until = `${ymd(last + DAY_MS)}T045959Z`
      lines.push(
        'BEGIN:VEVENT',
        `UID:${s.id.replace(/[^A-Za-z0-9]/g, '-')}-${i}@pathway`,
        `DTSTAMP:${stamp.toISOString().replace(/[-:]|\.\d+/g, '')}`,
        `DTSTART;TZID=${uni.timeZone}:${ymd(first)}T${hm(m.start)}`,
        `DTEND;TZID=${uni.timeZone}:${ymd(first)}T${hm(m.end)}`,
        `RRULE:FREQ=WEEKLY${m.weeks ? ';INTERVAL=2' : ''};BYDAY=${BY[m.day]};UNTIL=${until}`,
        `SUMMARY:${esc(`${s.course} ${s.code}`)}`,
        ...(room ? [`LOCATION:${esc(room)}`] : []),
        `DESCRIPTION:${esc('Proposed schedule from Pathway. Not a registration.')}`,
        'END:VEVENT',
      )
    })
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n')
}
