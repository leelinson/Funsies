import type { Day, Meeting, Section, Term, University } from './types'

export type Schedule = { sections: Section[]; /** What was found but could not be used, in words. */ unread: string[] }

const PARTS: [RegExp, string][] = [[/^lec/i, 'LEC'], [/^rec|^rct/i, 'RCT'], [/^lab/i, 'LAB'], [/^sem/i, 'SEM'], [/^stu/i, 'STU'], [/^tut/i, 'TUT']]
const DAY = 'mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|mo|tu|we|th|fr|sa|su|[mtwrf]'
const CLOCK = '(\\d{1,2})(?:[:.](\\d{2}))?\\s*(?:([ap])\\.?m\\b\\.?)?'
const TIME = new RegExp(`(?<![a-z])((?:(?:${DAY})(?:[\\s,/&.]+|and\\s+)*)+)(?:from\\s+|at\\s+)?${CLOCK}\\s*(?:[-\\u2010-\\u2015]|to|until)\\s*${CLOCK}(?![\\d:/])`, 'gi')
const CODE = /(?<![A-Za-z])([A-Z]{2,6})[-\s]([UG][A-Z])[-.\s]*0*(\d{1,4})(?:\s*-\s*(\d{3})(?!\d))?/g
const PART = /(?<![A-Za-z])(?:lecture|recitation|laboratory|lab|seminar|studio|tutorial|LEC|RCT|SEM|STU|TUT)(?![A-Za-z])/gi
const NUMBER = /\bsection\s*:?\s*(\d{3})\b|(?<![\d.:/-])(\d{3})(?=[\s,|-]+(?:lecture|recitation|lab|seminar|studio|tutorial|LEC|RCT|SEM|STU|TUT)\b)/gi

const dayOf = (word: string) => /^th|^r$/i.test(word) ? 4 : { m: 1, t: 2, w: 3, f: 5 }[word[0].toLowerCase()] ?? null

function span([h1, m1, a, h2, m2, b]: (string | undefined)[]): [number, number] | null {
  const at = (h: string, m = '0', half?: string) => (half ? (Number(h) % 12) + (half.toLowerCase() === 'p' ? 12 : 0) : Number(h)) * 60 + Number(m)
  // Without am or pm, 8 to 12 is morning and 1 to 7 is afternoon. "11:00 - 12:15PM" starts in the morning.
  const end = at(h2!, m2, b ?? a ?? (Number(h2) < 8 ? 'p' : undefined))
  let start = at(h1!, m1, a ?? b ?? (Number(h1) < 8 ? 'p' : undefined))
  if (!a && start >= end) start -= 720
  return start >= 360 && start < end && end <= 1440 && end - start <= 480 ? [start, end] : null
}

/** Reads classes from text copied out of Albert or a class search: a course code, then its parts and times in any layout. */
export function parseSchedule(uni: University, term: Term, text: string): Schedule {
  const known = new Map(uni.courses.map((c) => [c.code.replace(/[-\s]/g, ''), c.code]))
  const found = new Map<string, Section>()
  const seen = new Map<string, boolean>()
  const unread = new Set<string>()
  const named = [...text.matchAll(/\b(fall|january|winter|spring|summer)\s+(20\d\d)\b/gi)].map((m) => `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${m[2]}`)
  if (named.length && !named.includes(term.name)) unread.add(`This looks like ${named[0]}, and you are planning ${term.name}`)

  let course: string | null = null
  let [part, number, used]: [string, string, boolean] = ['LEC', '', false]
  const next = () => { if (used) [part, number, used] = ['LEC', '', false] }
  const marks = [[CODE, 'code'], [PART, 'part'], [NUMBER, 'number'], [TIME, 'time']] as const
  for (const { m, kind } of marks.flatMap(([re, kind]) => [...text.matchAll(re)].map((m) => ({ m, kind }))).sort((a, b) => a.m.index - b.m.index)) {
    if (kind === 'code') {
      course = known.get(m[1] + m[2] + m[3]) ?? null
      if (!course) unread.add(`${m[1]}-${m[2]} ${m[3]} is not among the courses Pathway has`)
      else if (!seen.has(course)) seen.set(course, false);
      [part, number, used] = ['LEC', m[4] ?? '', false]
    } else if (kind === 'part') { next(); part = PARTS.find(([re]) => re.test(m[0]))![1] }
    else if (kind === 'number') { next(); number = m[1] ?? m[2] }
    else if (course) {
      used = true
      seen.set(course, true)
      const time = span(m.slice(2))
      const words = [...m[1].matchAll(new RegExp(DAY, 'gi'))].map((d) => dayOf(d[0]))
      if (!time) { unread.add(`${course}: "${m[0].trim()}" is not a time Pathway can read`); continue }
      if (words.includes(null)) unread.add(`${course} meets on a weekend, which the week does not show`)
      const code = number ? `${part} ${number}` : part
      const id = `own-${course}-${term.id}-${code}`.replace(/\s/g, '-')
      const section = found.get(id) ?? { id, course, term: term.id, comp: part, code, officialId: number || code, meetings: [], status: 'unknown' as const }
      const meetings = section.meetings as Meeting[]
      for (const day of words) if (day && !meetings.some((x) => x.day === day && x.start === time[0])) meetings.push({ day: day as Day, start: time[0], end: time[1] })
      if (meetings.length) found.set(id, section)
    }
  }
  for (const [code, timed] of seen) if (!timed) unread.add(`${code} has no class time in this text`)
  return { sections: [...found.values()], unread: [...unread] }
}

/** Turns a calendar file into the text above, one event a line, keeping events that touch the term. */
export function fromICS(ics: string, timeZone: string, term: Term): string {
  return ics.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1).flatMap((event) => {
    const get = (key: string) => new RegExp(`^${key}[^:\\n]*:(.*)$`, 'm').exec(event)?.[1].trim() ?? ''
    const local = (v: string) => {
      const [, y, mo, d, h, mi, z] = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)\d\d(Z?)/.exec(v) ?? []
      if (!y) return null
      const wall = `${y}-${mo}-${d}T${h}:${mi}`
      return z ? new Date(`${wall}Z`).toLocaleString('sv-SE', { timeZone }).slice(0, 16).replace(' ', 'T') : wall
    }
    const [start, end] = [local(get('DTSTART')), local(get('DTEND'))]
    if (!start || !end) return []
    const rule = get('RRULE')
    const until = /UNTIL=(\d{4})(\d\d)(\d\d)/.exec(rule)?.slice(1).join('-') ?? (rule ? term.end : start.slice(0, 10))
    if (start.slice(0, 10) > term.end || until < term.start) return []
    const days = /BYDAY=([A-Z,]+)/.exec(rule)?.[1].split(',') ?? ['SU MO TU WE TH FR SA'.split(' ')[new Date(`${start}Z`).getUTCDay()]]
    return [`${`${get('SUMMARY')} ${get('DESCRIPTION')}`.replace(/\\n/g, ' ').replace(/\\(.)/g, '$1')} ${days.join(' ')} ${start.slice(11)} - ${end.slice(11)}`]
  }).join('\n')
}
