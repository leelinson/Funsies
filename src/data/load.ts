import type { Course, Day, Degree, Program, ProgramKind, Requirement, Season, Section, Instructor } from '../domain/types'

/** What scripts/import-data.mjs writes. */
type RawCourse = Omit<Course, 'school' | 'topics' | 'reserved' | 'url'> & { url?: string; reserved?: true; /** Set when a school without checked rules teaches it. */ school?: string }
type RawSection = Pick<Section, 'course' | 'code' | 'instructor' | 'also' | 'status' | 'seats' | 'links' | 'place' | 'topic' | 'teacher' | 'from' | 'to'> & { comp?: string; /** The number to register with, when it is not the section code. */ crn?: string } & { meetings: number[][] | 'tba' | 'async' }
export type Raw = { date: string; courses: RawCourse[]; sections?: RawSection[]; yearLong?: RawSection[]; instructors?: Instructor[]; places?: { id: string; name?: string }[]; sectionsDate?: string }

/** `list` is the number of a course list. Without one, the official wording is all there is to go by. */
export type RawPrograms = { lists: string[]; programs: (Omit<Program, 'schools' | 'requirements' | 'source'> & { schools: string; url: string; date: string; requirements: { id: string; label: string; text: string; need?: number; list?: number; shared?: true }[] })[] }

/** What scripts/import-supplied.mjs writes. */
export type Supplied = { date: string; programs: Record<string, { id: string; name: string; kind: string; school: string; url: string }[]>; sections: { course: string; code: string; comp: string; meetings: number[][] | 'tba'; topic?: string }[] }

/** Schools Pathway has programs, courses and times for, but no degree rules. */
export const listed = (uni: string, names: Record<string, string>): Degree[] => Object.entries(names).map(([id, school]) => ({
  id: `${uni}-${id}`, name: 'Undergraduate degree', school, listed: true, combinations: [], limits: [],
  requirements: [{ id: 'rules', label: 'Degree rules', kind: 'manual', text: `Pathway has the programs, courses and class times of ${school}, but does not check its degree rules yet. Follow the official page of your program.` }],
}))
export const suppliedPrograms = (uni: string, { programs, date }: Supplied): Program[] => programs[uni].map((p) => ({
  id: `${uni}-${p.id}`, name: p.name, kind: p.kind as ProgramKind, schools: [`${uni}-${p.school}`], partial: true, source: { url: p.url, date },
  requirements: [{ id: 'official', label: 'Program requirements', kind: 'manual', text: 'Pathway lists this program but does not check it. Read what it needs on its official page.' }],
}))
/** Supplied times fill gaps only: a course with an official schedule keeps that one whole. */
export const suppliedSections = ({ sections }: Supplied, term: string, official: Section[]): Section[] => {
  const has = new Set(official.map((s) => s.course))
  return sections.filter((s) => !has.has(s.course)).map((s) => ({
    ...s, id: `${s.course}-${term}-${s.code}`.replaceAll(' ', '-'), term, code: `Section ${s.code}`, officialId: s.code, status: 'unknown', supplied: true,
    meetings: typeof s.meetings === 'string' ? s.meetings : s.meetings.map(([day, start, end]) => ({ day: day as Day, start, end })),
  }))
}

export const courses = (raw: Raw, school: (code: string) => string, page: (code: string) => string, others: Degree[], reserved?: Course['reserved'], firstYear?: RegExp): Course[] =>
  raw.courses.map(({ reserved: held, school: away, ...c }) => ({ ...c, dept: c.dept || others.find((d) => d.id.endsWith(`-${away}`))!.school, url: c.url ?? page(c.code), about: c.about || 'No description published.', school: others.find((d) => d.id.endsWith(`-${away}`))?.id ?? school(c.code), topics: [], seasons: c.seasons as Season[], ...(held && { reserved }), ...(firstYear?.test(c.code) && { firstYear: true }) }))

export const sections = (raw: Raw, term: string, list = raw.sections): Section[] => (list ?? []).map((s) => ({
  ...s, id: `${s.course}-${term}-${s.code}`.replaceAll(' ', '-'), term, comp: s.comp ?? s.code.slice(0, 3), officialId: s.crn ?? s.code,
  meetings: typeof s.meetings === 'string' ? s.meetings : s.meetings.map(([day, start, end, weeks]) => ({ day: day as Day, start, end, // Term starts in an even week, as weekParity counts them.
    ...(weeks && { weeks: weeks === 1 ? 'even' : 'odd' }) })),
}))

/** Writes requirements against the imported courses, so a list such as "any 300-level ECO course" is never typed out. */
export const rules = (all: Course[]) => {
  const codes = (what: RegExp | string) => (typeof what === 'string' ? what.split(' ').map((c) => c.replace('_', ' ')).filter((c) => all.some((x) => x.code === c)) : all.map((c) => c.code).filter((c) => what.test(c)))
  const need = (id: string, label: string, amount: number, from: RegExp | string, text: string, shared?: true): Requirement =>
    ({ id, label, kind: 'credits', need: amount, match: { codes: codes(from) }, text, ...(shared && { shared }) })
  const manual = (id: string, label: string, text: string): Requirement => ({ id, label, kind: 'manual', text })
  return { codes, need, manual }
}

/** Every program the importer read, except the ones written by hand, which carry more of the small print. */
export const programs = (raw: RawPrograms, prefix: string, schools: Record<string, string[]>, hand: Program[], also: (id: string) => boolean = () => false): Program[] => {
  const lists = raw.lists.map((l) => l.split(','))
  const known = new Set(hand.map((p) => p.source?.url))
  return raw.programs.filter((p) => !known.has(p.url) || also(p.id)).map(({ url, date, ...p }) => ({
    ...p, id: `${prefix}-${p.id}`, kind: p.kind as ProgramKind, schools: schools[p.schools], source: { url, date },
    requirements: p.requirements.map(({ list, need, ...r }): Requirement => (list === undefined ? { ...r, kind: 'manual' } : { ...r, kind: 'credits', need: need!, match: { codes: lists[list] } })),
  }))
}
