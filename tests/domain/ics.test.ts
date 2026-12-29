import { expect, test } from 'vitest'
import { toICS } from '../../src/domain/ics'
import { weekParity } from '../../src/domain/timetable'
import { at, section, uni } from './fixtures'

const u = uni()
const make = (...s: Parameters<typeof toICS>[2]) => toICS(u, u.terms, s, new Date('2026-08-01T12:30:15.123Z'))
const unfold = (s: string) => s.replace(/\r\n /g, '').split('\r\n')
const get = (ics: string, name: string) => unfold(ics.slice(ics.indexOf('BEGIN:VEVENT'))).find((l) => l.startsWith(name))
const day = (s: string) => Date.parse(s)

test('CRLF everywhere and folding by octets without splitting a character', () => {
  const ics = make(section('A LEC1', [at(2, 9, 10)], { course: `${'é'.repeat(60)}, 数学; \\` }))
  expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  for (const l of ics.split('\r\n')) expect(Buffer.byteLength(l)).toBeLessThanOrEqual(75)
  expect(get(ics, 'SUMMARY')).toBe(`SUMMARY:${'é'.repeat(60)}\\, 数学\\; \\\\ LEC1`)
})
test('local times with both clock changes', () => {
  const ics = make(section('A LEC1', [at(2, 9, 10)]))
  expect(get(ics, 'DTSTART')).toBe('DTSTART;TZID=America/Toronto:20260908T090000')
  expect(get(ics, 'DTEND')).toBe('DTEND;TZID=America/Toronto:20260908T100000')
  expect(get(ics, 'DTSTAMP')).toBe('DTSTAMP:20260801T123015Z')
  expect(ics).toContain('TZID:America/Toronto')
  expect(ics).toMatch(/BEGIN:DAYLIGHT[^]*BYMONTH=3;BYDAY=2SU[^]*BEGIN:STANDARD[^]*BYMONTH=11;BYDAY=1SU/)
})
test('UNTIL covers a late class on the last day and nothing the day after', () => {
  // Term ends Tuesday 8 December, when local time is UTC-5.
  const until = get(make(section('A LEC1', [at(2, 21, 23)])), 'RRULE')!.match(/UNTIL=(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/)!
  const ms = Date.UTC(+until[1], +until[2] - 1, +until[3], +until[4], +until[5], +until[6])
  expect(ms).toBeGreaterThanOrEqual(day('2026-12-08T23:00-05:00'))
  expect(ms).toBeLessThan(day('2026-12-09T00:00-05:00'))
})
test('alternating weeks start on the right date', () => {
  const start = (weeks: 'odd' | 'even') => get(make(section('A LAB1', [at(1, 9, 11, weeks)])), 'DTSTART')!.match(/:(\d{4})(\d\d)(\d\d)/)!.slice(1).join('-')
  const [odd, even] = [start('odd'), start('even')]
  expect([odd, even].sort()).toEqual(['2026-09-14', '2026-09-21'])
  expect([weekParity(day(odd)), weekParity(day(even))]).toEqual(['odd', 'even'])
  expect(get(make(section('A LAB1', [at(1, 9, 11, 'odd')])), 'RRULE')).toContain('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO')
})
test('date ranges, including one with no class in it', () => {
  const ics = make(section('Y LEC1', [at(1, 9, 10)], { from: '2026-10-06', to: '2027-04-09' }))
  expect(get(ics, 'DTSTART')).toContain('20261012T')
  expect(get(ics, 'RRULE')).toContain('UNTIL=20270410T')
  expect(make(section('Y LEC1', [at(1, 9, 10)], { from: '2026-10-06', to: '2026-10-09' }))).not.toContain('VEVENT')
})
test('no event for tba or async; one per meeting with its own id', () => {
  expect(make(section('A LEC1', 'tba'), section('B LEC1', 'async'))).not.toContain('VEVENT')
  const uids = unfold(make(section('A LEC1', [at(1, 9, 10), at(3, 9, 10)]), section('B LEC1', [at(2, 9, 10)]))).filter((l) => l.startsWith('UID'))
  expect(new Set(uids).size).toBe(3)
})
test('a room is included only when it is known', () => {
  const v = { ...u, places: [{ id: 'hart', name: 'Hart Annex, room 2', area: 'west' }] }
  const room = (place?: string) => get(toICS(v, v.terms, [section('A LEC1', [at(1, 9, 10)], { place })], new Date(0)), 'LOCATION')
  expect([room('hart'), room('gone'), room()]).toEqual(['LOCATION:Hart Annex\\, room 2', undefined, undefined])
})
