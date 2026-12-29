import type { Course, Day, Program, ProgramKind, Requirement, Season, Section, Instructor } from '../domain/types'

/** What scripts/import-data.mjs writes. */
type RawCourse = Omit<Course, 'school' | 'topics' | 'reserved' | 'url'> & { url?: string; reserved?: true }
type RawSection = Pick<Section, 'course' | 'code' | 'instructor' | 'also' | 'status' | 'seats' | 'links' | 'place' | 'topic' | 'teacher' | 'from' | 'to'> & { comp?: string } & { meetings: number[][] | 'tba' | 'async' }
export type Raw = { date: string; courses: RawCourse[]; sections?: RawSection[]; yearLong?: RawSection[]; instructors?: Instructor[]; places?: { id: string; name?: string }[]; sectionsDate?: string }

/** `list` is the number of a course list. Without one, the official wording is all there is to go by. */
export type RawPrograms = { lists: string[]; programs: (Omit<Program, 'schools' | 'requirements' | 'source'> & { schools: string; url: string; date: string; requirements: { id: string; label: string; text: string; need?: number; list?: number; shared?: true }[] })[] }

export const courses = (raw: Raw, school: (code: string) => string, page: (code: string) => string, reserved?: Course['reserved'], firstYear?: RegExp): Course[] =>
  raw.courses.map(({ reserved: held, ...c }) => ({ ...c, url: c.url ?? page(c.code), about: c.about || 'No description published.', school: school(c.code), topics: [], seasons: c.seasons as Season[], ...(held && { reserved }), ...(firstYear?.test(c.code) && { firstYear: true }) }))

export const sections = (raw: Raw, term: string, list = raw.sections): Section[] => (list ?? []).map((s) => ({
  ...s, id: `${s.course}-${term}-${s.code}`.replaceAll(' ', '-'), term, comp: s.comp ?? s.code.slice(0, 3), officialId: s.code,
  meetings: typeof s.meetings === 'string' ? s.meetings : s.meetings.map(([day, start, end]) => ({ day: day as Day, start, end })),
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
