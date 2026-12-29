import type { Course, Meeting, Section, University } from '../../src/domain/types'

export const course = (code: string, more: Partial<Course> = {}): Course =>
  ({ code, title: code, credits: 1, level: 100, dept: 'Test', about: '', official: '', school: 'school', seasons: ['fall', 'winter'], topics: [], ...more })

export const section = (id: string, meetings: Section['meetings'], more: Partial<Section> = {}): Section => {
  const [c, code] = id.split(' ')
  return { id, course: c, code, comp: code.replace(/\d+$/, ''), term: 'fall', officialId: id, status: 'open', meetings, ...more }
}

/** Hours, not minutes: at(1, 9, 11) is Monday 9 to 11. */
export const at = (day: Meeting['day'], from: number, to: number, weeks?: Meeting['weeks']): Meeting =>
  ({ day, start: from * 60, end: to * 60, ...(weeks && { weeks }) })

export const uni = (more: Partial<University> = {}): University => ({
  id: 'uoft', name: 'Test', short: 'T', registrar: { name: '', url: '' }, timeZone: 'America/Toronto', creditStep: '0.5',
  letters: null, pass: '50', gradeHint: '', groupLabel: '', source: '', dataAsOf: '',
  terms: [
    { id: 'fall', name: 'Fall', season: 'fall', published: true, start: '2026-09-08', end: '2026-12-08' },
    { id: 'winter', name: 'Winter', season: 'winter', published: true, start: '2027-01-11', end: '2027-04-09' },
  ],
  courses: [], sections: [], instructors: [], programs: [], unsupported: [], sample: { degree: '', programs: [], attempts: [], paste: '', saved: [] },
  city: '', links: { catalogue: { name: '', url: '' }, sections: { name: '', url: '' }, audit: { name: '', url: '' } },
  load: { usual: 2.5, max: 3, summerMax: 1 }, degrees: [], places: [], walk: {}, walkWithin: 5, reviews: [], ...more,
})
export const LETTERS = ['F', 'D', 'D+', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A']

/** Small seeded generator (mulberry32), so a failure can be repeated. */
export const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
