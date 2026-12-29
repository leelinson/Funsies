import { expect, test } from 'vitest'
import { universities } from '../../src/data'
import { bringTimes } from '../../src/domain/edit'
import { fromICS, parseSchedule } from '../../src/domain/schedule'
import { when } from '../../src/domain/timetable'
import { blank, clean } from '../../src/ui/store'

const nyu = universities[1]
const term = nyu.terms[0]
const read = (text: string) => parseSchedule(nyu, term, text)
const lines = (text: string) => read(text).sections.map((s) => `${s.course} ${s.code}: ${(s.meetings as { day: number; start: number; end: number }[]).map((m) => `${m.day} ${m.start}-${m.end}`).join(', ')}`)

test('reads the list layout, with a new section on every row', () => {
  expect(lines(`ECON-UA 1 - Introduction to Macroeconomics
Status\tUnits
Enrolled\t4.00
Class Nbr\tSection\tComponent\tDays & Times\tRoom\tInstructor\tStart/End Date
12345
001
Lecture
MoWe 9:30AM - 10:45AM
Silver 405
A Person
01/19/2027 - 05/04/2027
12346
003
Recitation
Fr 11:00AM - 12:15PM
CSCI-UA 101 - Intro to Computer Science
8800
002
Lecture
TuTh 2:00PM - 3:15PM`)).toEqual(['ECON-UA 1 LEC 001: 1 570-645, 3 570-645', 'ECON-UA 1 RCT 003: 5 660-735', 'CSCI-UA 101 LEC 002: 2 840-915, 4 840-915'])
})

test('reads the class search layout and loose typing', () => {
  expect(lines(`CSCI-UA 101 | 4 units
Class#: 8243 Section: 001 Class Status: Open
01/19/2027 - 05/04/2027 Mon,Wed 9.30 AM - 10.45 AM at SILV 401
Component: Lecture`)[0]).toBe('CSCI-UA 101 LEC 001: 1 570-645, 3 570-645')
  expect(lines('ECON-UA 2-004 TR 11:00-12:15')).toEqual(['ECON-UA 2 LEC 004: 2 660-735, 4 660-735'])
  expect(lines('ECON-UA 2 Tuesday and Thursday from 2 to 3:15')).toEqual(['ECON-UA 2 LEC: 2 840-915, 4 840-915'])
  expect(lines('ECON-UA 2 SaSu 9:00AM - 10:00AM')).toEqual(['ECON-UA 2 LEC: 6 540-600, 7 540-600'])
  expect(lines('ECON-UA 2 MW 11:00 - 12:15PM')).toEqual(['ECON-UA 2 LEC: 1 660-735, 3 660-735'])
})

test('says what it could not use, and never hands a time to the wrong course', () => {
  const { sections, unread } = read('Fall 2026\nMA-UY 9999 Lecture Mo 9:00AM - 10:00AM\nECON-UA 2 TBA')
  expect(sections).toEqual([])
  expect(unread).toHaveLength(3)
  expect(unread.join()).toMatch(/This looks like Fall 2026.*MA-UY 9999.*ECON-UA 2 has no class time/)
})

test('reads a calendar file, in local time or UTC, and skips other terms', () => {
  const event = (dt: string, rule: string, name: string) => `BEGIN:VEVENT\r\n${dt}\r\n${rule}\r\nSUMMARY:${name}\r\nEND:VEVENT\r\n`
  const ics = event('DTSTART;TZID=America/New_York:20270120T093000\r\nDTEND;TZID=America/New_York:20270120T104500', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270504T035959Z', 'ECON-UA 1 Lecture')
    + event('DTSTART:20270121T190000Z\r\nDTEND:20270121T201500Z', 'RRULE:FREQ=WEEKLY;UNTIL=20270504T035959Z', 'ECON-UA 2')
    + event('DTSTART:20260910T190000Z\r\nDTEND:20260910T201500Z', 'RRULE:FREQ=WEEKLY;UNTIL=20261210T035959Z', 'CSCI-UA 101')
  expect(lines(fromICS(ics, nyu.timeZone, term))).toEqual(['ECON-UA 1 LEC: 1 570-645, 3 570-645', 'ECON-UA 2 LEC: 4 840-915'])
})

test('brought times survive a reload, and a part with two sections is left to choose', () => {
  const { sections } = read('ECON-UA 1\n001 Lecture MoWe 9:30AM - 10:45AM\n002 Recitation Fr 9:00AM - 10:15AM\n003 Recitation Fr 11:00AM - 12:15PM')
  const p = bringTimes(nyu, term.id, sections)(blank(nyu))
  expect(p.plan[0].sections).toEqual([sections[0].id])
  expect(clean(nyu, JSON.parse(JSON.stringify(p)))).toEqual(p)
  expect(when(sections[0])).toContain('9:30')
  expect(clean(nyu, { ...p, own: [{ ...sections[0], meetings: [{ day: 9 }] }] }).own).toBeUndefined()
})
