import type { Day, Meeting, Section } from '../domain/types'

const DAY: Record<string, Day> = { M: 1, T: 2, W: 3, R: 4, F: 5 }
const TIME = /^([MTWRF]+) (\d{1,2}):(\d\d)-(\d{1,2}):(\d\d)(?: (odd|even))?$/

function meetings(text: string): Section['meetings'] {
  if (text === 'tba' || text === 'async') return text
  return text.split(', ').flatMap((part): Meeting[] => {
    const m = TIME.exec(part)
    if (!m) throw new Error(`Bad meeting time: ${part}`)
    const [start, end] = [+m[2] * 60 + +m[3], +m[4] * 60 + +m[5]]
    return [...m[1]].map((d) => ({ day: DAY[d], start, end, ...(m[6] && { weeks: m[6] as 'odd' | 'even' }) }))
  })
}

/**
 * Reads one term of sections. A course line is followed by its section lines:
 *   ECX200Y1 | 2027-09-07..2028-04-07        (dates only when it runs outside the term)
 *   LEC0101 | MW 10:00-11:30, F 9:00-10:00 | instructorId
 *   PRA0101 | R 14:00-16:00 odd | | full; with LEC0101/LEC0201; @sable
 * Days are M T W R F, with R for Thursday. Flags are separated by '; ' in any order: full, cancelled,
 * the sections it must be taken with, or @ and a place id. Without @ the room is not announced, or online.
 */
export function sections(term: string, text: string): Section[] {
  let course = ''
  let dates: { from?: string; to?: string } = {}
  return text.split('\n').map((l) => l.trim()).filter(Boolean).flatMap((line): Section[] => {
    const [code, times, instructor, flags] = line.split('|').map((s) => s.trim())
    const comp = /^(LEC|TUT|PRA|RCT|LAB) ?\d+$/.exec(code)?.[1]
    if (!comp) {
      course = code
      const [from, to] = times?.split('..') ?? []
      dates = to ? { from, to } : {}
      return []
    }
    const section: Section = {
      id: `${course}-${term}-${code}`.replace(/ /g, ''), course, term, comp, code, officialId: code,
      meetings: meetings(times), status: 'open', ...dates, ...(instructor && { instructor }),
    }
    for (const flag of flags?.split('; ') ?? []) {
      if (flag === 'full' || flag === 'cancelled') section.status = flag
      else if (flag.startsWith('with ')) section.links = flag.slice(5).split('/')
      else if (/^@[a-z]+$/.test(flag)) section.place = flag.slice(1)
      else throw new Error(`Bad section flag: ${line}`)
    }
    return [section]
  })
}
