import type { Course, Day, Requirement, Season, Section, Instructor } from '../domain/types'

/** What scripts/import-data.mjs writes. */
type RawCourse = Omit<Course, 'school' | 'topics' | 'reserved'> & { reserved?: true }
type RawSection = Pick<Section, 'course' | 'code' | 'instructor' | 'also' | 'status' | 'seats' | 'links' | 'place'> & { meetings: number[][] | 'tba' | 'async' }
export type Raw = { date: string; courses: RawCourse[]; sections?: RawSection[]; instructors?: Instructor[]; places?: { id: string }[] }

export const courses = (raw: Raw, school: (code: string) => string, reserved?: Course['reserved'], firstYear?: RegExp): Course[] =>
  raw.courses.map(({ reserved: held, ...c }) => ({ ...c, about: c.about || 'No description published.', school: school(c.code), topics: [], seasons: c.seasons as Season[], ...(held && { reserved }), ...(firstYear?.test(c.code) && { firstYear: true }) }))

export const sections = (raw: Raw, term: string): Section[] => (raw.sections ?? []).map((s) => ({
  ...s, id: `${s.course}-${term}-${s.code}`, term, comp: s.code.slice(0, 3), officialId: s.code,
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
