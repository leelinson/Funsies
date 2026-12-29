import { expect, test } from 'vitest'
import { audit } from '../../src/domain/audit'
import type { Context } from '../../src/domain/context'
import { NO_FILTERS, decode, discover, encode, facts, parseIntent, suggest, type Filters } from '../../src/domain/discover'
import type { Course, Day, Degree, Planned, Profile, Review, Section, University } from '../../src/domain/types'
import { at, course as base, random, section, uni } from './fixtures'

const course = (code: string, title: string, dept: string, more: Partial<Course> = {}) =>
  base(code, { title, dept, school: 'arts', official: '', seasons: ['fall'], level: Number(code[3]) * 100, credits: 0.5, ...more })
const LIVING = 'Living things and their environment'
const SOCIETY = 'Society and its institutions'
const courses = [
  course('ECX101H1', 'Principles of microeconomics', 'Economics', { group: SOCIETY }),
  course('ECX306H1', 'Labour economics', 'Economics', { group: SOCIETY, prereq: { course: 'ECX200Y1' } }),
  course('ECX320H1', 'Economics of cities', 'Economics', { group: SOCIETY, prereq: { course: 'ECX101H1' }, syllabus: { from: 'Fall 2025', hours: [4, 6], parts: [] } }),
  course('ECX410H1', 'Seminar', 'Economics', { prereq: { manual: 'At least 9.0 credits' } }),
  course('RSX230H1', 'Financial markets', 'Management', { topics: ['stocks', 'finance'], syllabus: { from: 'Fall 2025', hours: [8, 11], parts: [] } }),
  course('RSX333H1', 'Corporate finance', 'Management', { prereq: { course: 'RSX230H1' } }),
  course('PSX100H1', 'Introductory psychology', 'Psychology'),
  course('PSX240H1', 'Social psychology', 'Psychology'),
  course('BIX150H1', 'Organisms', 'Biology', { group: LIVING }),
  course('CSX108H1', 'Programming', 'Computer science', { credits: 1 }),
]
const sections = [
  section('ECX101H1 LEC1', [at(1, 9, 10)], { instructor: 'osei' }),
  section('ECX306H1 LEC1', [at(5, 13, 14)], { instructor: 'garcia' }),
  section('ECX320H1 LEC1', [at(2, 12, 13)], { instructor: 'osei' }), section('ECX320H1 LEC2', [at(5, 9, 10)], { instructor: 'chen' }), section('ECX320H1 TUT1', [at(4, 12, 13)]),
  section('ECX410H1 LEC1', 'tba', { instructor: 'chen' }),
  section('RSX230H1 LEC1', [at(5, 9, 10)], { instructor: 'garcia' }), section('RSX230H1 LEC2', [at(3, 9, 10)], { status: 'full' }),
  section('RSX333H1 LEC1', [at(5, 14, 15)]),
  section('PSX100H1 LEC1', 'async'), section('PSX240H1 LEC1', [at(3, 14, 15)], { instructor: 'garcia' }),
  section('BIX150H1 LEC1', [at(2, 9, 10)], { instructor: 'garcia' }), section('BIX150H1 LEC2', [at(1, 9, 10)], { instructor: 'osei' }),
]
const instructors = [['osei', 'Amara Osei'], ['garcia', 'Zoé García'], ['chen', 'Lee Chen']].map(([id, name]) => ({ id, name, title: '', dept: '', taught: {} }))
let n = 0
const reviews = (instructor: string, code: string, overall: number, difficulty: number, count = 5): Review[] => Array.from({ length: count }, () =>
  ({ id: `r${n++}`, instructor, course: code, term: 'Fall 2025', overall, difficulty, again: true, tags: [], date: '2026-01-01', source: 'demo' }))
const breadth = { id: 'breadth', label: 'Breadth', text: '', kind: 'spread' as const, groups: [LIVING, SOCIETY], each: 0.5, count: 2 }
const degree = (more: Degree['requirements'] = []): Degree => ({
  id: 'arts', name: 'Arts', school: 'arts', combinations: [], limits: [],
  requirements: [{ id: 'total', label: 'Total credits', text: '', kind: 'credits', need: 20, match: {}, shared: true }, breadth, ...more],
})
const done = (code: string) => ({ code, status: 'done' as const, grade: '80' })
const planned = (code: string, ...s: string[]): Planned => ({ code, term: 'fall', sections: s })
const context = (profile: Partial<Profile> = {}, more: Partial<University> = {}, deg: Degree | null = degree()): Context => {
  const from = uni()
  const u = uni({
    groupLabel: 'Breadth', places: [], walk: {}, walkWithin: 5, degrees: deg ? [deg] : [], courses, sections, instructors,
    terms: from.terms.map((t) => ({ ...t, name: t.id === 'fall' ? 'Fall 2026' : 'Winter 2027', season: t.id as 'fall', published: true })),
    reviews: [...reviews('osei', 'ECX320H1', 4.6, 2, 11), ...reviews('garcia', 'PSX240H1', 3, 4)], ...more,
  })
  const p: Profile = {
    degree: 'arts', programs: [], attempts: [done('ECX101H1')], complete: true, saved: [], name: '', plan: [], away: [], scenarios: [], variations: [], blocks: [],
    prefs: { daysOff: [], notBefore: null, notAfter: null, maxGap: null, avoidFull: false, travel: true, instructors: [] }, term: 'fall', pace: 2, reviews: [], ...profile,
  }
  return { uni: u, profile: p, term: u.terms.find((t) => t.id === p.term)!, audit: deg && audit(u, deg, [], p.attempts, p.plan) }
}
const ctx = context()
const only = (f: Partial<Filters>): Filters => ({ ...NO_FILTERS, ...f })
const codes = (c: Context, f: Partial<Filters>) => discover(c, only(f)).results.map((x) => x.course.code)
const why = (c: Context, f: Partial<Filters>) => Object.fromEntries(discover(c, only(f)).hidden.map((h) => [h.why, h.count]))
const parse = (q: string, c = ctx) => {
  const { filters, read } = parseIntent(c, q)
  return { read, ...Object.fromEntries(Object.entries(filters).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(NO_FILTERS[k as keyof Filters]))) }
}

test('everyday phrases become filters, with nothing left over', () => {
  const cases: [string, Partial<Filters>, string[]?][] = [
    ['interesting electives without prerequisites', { noPrereq: true }, ['No prerequisites']],
    ['electives with no prereqs', { noPrereq: true }],
    ['courses that satisfy my remaining breadth requirement', { req: 'arts:breadth' }, ['Counts toward Breadth']],
    ['core requirement', { req: 'arts:breadth' }],
    ['half credit biology', { credits: [0.5], dept: ['Biology'] }],
    ['breadth', { req: 'arts:breadth' }],
    ['courses that count toward my degree', { counts: true }],
    ['courses that fit my timetable', { fits: true }, ['Fits your timetable']],
    ['fits in my schedule', { fits: true }],
    ['courses with highly rated professors', { minRating: 4 }, ['Professor rated 4 or higher']],
    ['good profs', { minRating: 4 }],
    ['courses with a manageable workload', { maxHours: 7 }, ['Up to 7 hours a week']],
    ['easy 200-level psychology', { maxDifficulty: 2.5, level: [200], dept: ['Psychology'] }],
    ['economics after 11am', { dept: ['Economics'], notBefore: 660 }, ['Nothing before 11 AM', 'Economics']],
    ['300 level economics I can take', { level: [300], dept: ['Economics'], eligible: true }],
    ['nothing before 10', { notBefore: 600 }, ['Nothing before 10 AM']],
    ['nothing after 5', { notAfter: 1020 }, ['Nothing after 5 PM']],
    ['between 10:30 and 4 p.m.', { notBefore: 630, notAfter: 960 }],
    ['no mornings', { notBefore: 720 }],
    ['Tuesday and Thursday only', { daysOff: [1, 3, 5] }, ['Only Tuesday and Thursday']],
    ['no classes on Monday or Friday', { daysOff: [1, 5] }, ['No Monday or Friday classes']],
    ['fridays off', { daysOff: [5] }],
    ['open sections', { open: true }, ['Open sections']],
    ['courses with Amara Osei', { instructor: 'osei' }, ['With Amara Osei']],
    ['psychology with garcia', { instructor: 'garcia', dept: ['Psychology'] }],
    ['300+ level', { level: [300, 400] }, ['300-level or higher']],
    ['economics', { dept: ['Economics'] }, ['Economics']],
    ['econ or psych without fridays', { dept: ['Economics', 'Psychology'], daysOff: [5] }],
    ['cs courses this term', { dept: ['Computer science'], offered: true }],
    ['living things', { group: [LIVING] }],
  ]
  for (const [q, filters, read] of cases) {
    expect(parse(q), q).toEqual({ ...filters, read: expect.any(Array) })
    if (read) expect(parse(q).read, q).toEqual(read)
  }
})

test('a topic stays a search beside the filters it came with', () => {
  expect(parse('finance courses with no Friday classes')).toEqual({ text: 'finance', daysOff: [5], read: ['No Friday classes', '"finance"'] })
  expect(codes(ctx, { text: 'finance' })).toEqual(['RSX333H1', 'RSX230H1'])
  // Where finance is a department it becomes one.
  expect(parse('finance courses with no Friday classes', context({}, { courses: [course('FIX100H1', 'Money', 'Finance')] }))).toMatchObject({ dept: ['Finance'], daysOff: [5] })
})

test('typos in common words are read', () => {
  expect(parse('no firday classes')).toMatchObject({ daysOff: [5] })
  expect(parse('without prerequsites')).toMatchObject({ noPrereq: true })
  expect(parse('fits my timetabel')).toMatchObject({ fits: true })
  expect(parse('psycholgy after 1')).toMatchObject({ dept: ['Psychology'], notBefore: 780 })
})

test('plain searches stay exactly as typed', () => {
  for (const q of ['labour economics', 'ECX320', 'econ 320', 'garcia', 'zzzz', 'ecx', 'corporate finance']) expect(parse(q), q).toEqual({ text: q, read: [] })
  expect(parse('')).toEqual({ read: [] })
  expect(codes(ctx, { text: 'econ 320' })).toEqual(['ECX320H1'])
  expect(codes(ctx, { text: 'zzzz' })).toEqual([])
})

test('a word that would empty the list is set aside, and said so', () => {
  expect(parse('whimsical economics after 11')).toEqual({ text: 'economics', notBefore: 660, read: ['Nothing before 11 AM', '"economics"', 'Ignored "whimsical"'] })
  expect(parse('ECX999 no fridays')).toMatchObject({ text: 'ecx999' })
})

test('without a degree nothing is claimed about requirements', () => {
  const guest = context({ degree: null }, {}, null)
  expect(parse('remaining breadth requirement', guest)).toMatchObject({ counts: true })
  expect(discover(guest, only({ counts: true }))).toEqual({ results: [], hidden: [{ why: 'Choose a degree to see what counts', count: courses.length, off: { counts: false } }] })
  expect(codes(guest, {})).toHaveLength(courses.length)
})

test('or inside a facet, and across facets', () => {
  expect(codes(ctx, { dept: ['Economics', 'Biology'], level: [100] }).sort()).toEqual(['BIX150H1', 'ECX101H1'])
})

test('eligible keeps conditional, and counts what it cannot confirm apart', () => {
  const c = context({ attempts: [{ code: 'ECX101H1', status: 'now' }] })
  expect(codes(c, { eligible: true, dept: ['Economics'] })).toEqual(['ECX320H1'])
  expect(why(c, { eligible: true, dept: ['Economics'] })).toMatchObject({ "Prerequisites we can't confirm": 1, 'Prerequisite missing': 1, 'Already completed or in progress': 1 })
})

test('times: every filter has to hold for one set of sections', () => {
  // LEC1 is late enough and LEC2 is on Friday, so each filter passes alone but only together with LEC1.
  expect(codes(ctx, { dept: ['Economics'], notBefore: 660, daysOff: [5] })).toEqual(['ECX320H1'])
  // Professor Chen only teaches the early Friday section.
  expect(codes(ctx, { dept: ['Economics'], notBefore: 660, instructor: 'chen' })).toEqual([])
  expect(discover(ctx, only({ dept: ['Economics'], notBefore: 660, instructor: 'chen' })).hidden).toEqual(expect.arrayContaining([
    { why: 'Starts before 11 AM', count: 1, off: { notBefore: null } }, { why: 'Times not announced yet', count: 1, off: { notBefore: null } },
    { why: 'Not taught by Lee Chen in Fall 2026', count: 2, off: { instructor: null } }]))
})

test('unannounced times never pass a time filter; online without set times does', () => {
  const list = codes(ctx, { notBefore: 480 })
  expect(list).toContain('PSX100H1')
  expect(list).not.toContain('ECX410H1')
  expect(why(ctx, { notBefore: 480 })).toEqual({ 'Times not announced yet': 1, 'No sections in Fall 2026': 1 })
  expect(why(ctx, { fits: true })).toMatchObject({ 'Times not announced yet': 1 })
})

test('unrated is not badly rated, and unknown workload or difficulty is said', () => {
  expect(codes(ctx, { minRating: 4 })).toEqual(['BIX150H1', 'ECX320H1', 'ECX101H1'])
  expect(why(ctx, { minRating: 4 })).toMatchObject({ 'No professor rating yet': 3, 'Professor rated under 4': 3 })
  expect(codes(ctx, { maxDifficulty: 2.5 })).toEqual(['ECX320H1'])
  expect(why(ctx, { maxDifficulty: 2.5 })).toEqual({ 'Difficulty above 2.5': 1, 'No demo reviews, so difficulty is unknown': 8 })
  expect(codes(ctx, { maxHours: 7 })).toEqual(['ECX320H1'])
  expect(why(ctx, { maxHours: 7 })).toMatchObject({ 'Workload unknown': 8, 'Can take more than 7 hours a week': 1 })
})

test('hidden counts match what turning the filter off brings back', () => {
  const f = only({ eligible: true, daysOff: [5], open: true, minRating: 3, level: [200, 300] })
  const { results, hidden } = discover(ctx, f)
  expect(hidden.length).toBeGreaterThan(0)
  const by = Map.groupBy(hidden, (h) => JSON.stringify(h.off))
  for (const list of by.values())
    expect(discover(ctx, { ...f, ...list[0].off }).results.length - results.length, list[0].why).toBe(list.reduce((t, h) => t + h.count, 0))
})

test('requirement filter: helps, already covered, and gone', () => {
  expect(codes(ctx, { req: 'arts:breadth' })).toEqual(['BIX150H1'])
  const full = context({ attempts: [done('ECX101H1'), done('BIX150H1')] })
  expect(why(full, { req: 'arts:breadth' })).toEqual({ 'Breadth needs nothing more': courses.length })
  expect(why(ctx, { req: 'old:key' })).toEqual({ 'That requirement is not in your degree plan': courses.length })
})

test('fit covers the whole course, names what is in the way, and offers one complete set', () => {
  const c = context({ plan: [planned('PSX240H1', 'PSX240H1 LEC1')], blocks: [{ id: 'w', label: 'Work', days: [2], start: 480, end: 660 }] })
  const fit = (code: string, x = c) => facts(x, courses.find((k) => k.code === code)!).fitTimes
  expect(fit('ECX320H1')).toMatchObject({ state: 'fits', text: 'Fits your Fall 2026 timetable' })
  expect(fit('ECX320H1').sets!.map((s) => s.comp)).toEqual(['LEC', 'TUT'])
  expect(fit('BIX150H1').sets!.map((s) => s.code)).toEqual(['LEC2'])
  expect(fit('ECX410H1')).toEqual({ state: 'unknown', text: 'Times not announced yet', sets: null })
  expect(fit('CSX108H1')).toEqual({ state: 'none', text: 'No sections in Fall 2026', sets: null })
  const busy = context({ blocks: [{ id: 'w', label: 'Work', days: [4], start: 480, end: 1200 }] })
  expect(fit('ECX320H1', busy)).toEqual({ state: 'clash', text: 'Overlaps Work', sets: null })
  // A planned course with no section yet leaves the answer open.
  expect(fit('ECX320H1', context({ plan: [planned('PSX240H1')] })).text).toBe('Fits the Fall 2026 times you have so far')
  const full = context({}, { sections: sections.map((s): Section => ({ ...s, status: 'full' })) })
  expect(fit('RSX230H1', full).text).toBe('Fits, but LEC1 is full')
})

test('shown sections match the time filters', () => {
  const [x] = discover(ctx, only({ text: 'ECX320H1', daysOff: [1, 2, 3] })).results
  expect(x.fitTimes.sets!.map((s) => s.code)).toEqual(['LEC2', 'TUT1'])
  expect(x.reasons.join()).not.toContain('Osei')
})

test('reasons are about this student, best first', () => {
  const c = context({ plan: [planned('PSX240H1', 'PSX240H1 LEC1')] })
  const say = (code: string, x = c) => facts(x, courses.find((k) => k.code === code)!).reasons
  expect(say('BIX150H1')).toEqual(['Counts toward Breadth: Living things', 'Fits your Fall 2026 timetable', 'No prerequisites'])
  expect(say('ECX320H1')).toEqual(['Fits your Fall 2026 timetable', 'Taught by Amara Osei, rated 4.6 from 11 demo reviews', 'About 4 to 6 hours a week in one past syllabus'])
  expect(say('RSX230H1', ctx)).toEqual(['No prerequisites', 'Unlocks 1 later course'])
  expect(say('ECX101H1')).toEqual([])
  // Too few reviews to recommend anyone by.
  const few = context({}, { reviews: reviews('osei', 'ECX320H1', 5, 2, 4) })
  expect(say('ECX320H1', few).join()).not.toContain('Osei')
})

test('with no search, useful courses lead and unavailable ones trail', () => {
  const list = codes(ctx, {})
  expect(list[0]).toBe('BIX150H1')
  expect(list.at(-1)).toBe('ECX101H1')
  expect(discover(ctx, only({ text: 'psychology' }))).toMatchObject({ hidden: [] })
})

test('suggestions are varied, open to the student and offered', () => {
  const extra = Array.from({ length: 5 }, (_, i) => course(`BIX16${i}H1`, `Life ${i}`, 'Biology', { group: LIVING }))
  const c = context({ plan: [planned('PSX240H1')] }, { courses: [...courses, ...extra], sections: [...sections, ...extra.map((x) => section(`${x.code} LEC1`, [at(3, 9, 10)]))] })
  const got = suggest(c, 5)
  expect(got.filter((x) => x.helping.length)).toHaveLength(2)
  expect(got.length).toBeGreaterThan(3)
  for (const x of got) {
    expect(['eligible', 'conditional']).toContain(x.fit.status)
    expect(['ECX101H1', 'PSX240H1', 'ECX410H1', 'CSX108H1']).not.toContain(x.course.code)
  }
  const pair = [course('MTX133Y1', 'One', 'Mathematics', { exclusions: ['MTX137Y1'] }), course('MTX137Y1', 'Two', 'Mathematics')]
  expect(suggest(context({}, { courses: pair, sections: pair.map((x) => section(`${x.code} LEC1`, 'async')) }), 5)).toHaveLength(1)
})

test('filters survive a link, and junk does not', () => {
  const all = only({
    text: "crème & co ~ 50% -_- 'x'", dept: ['Art history', 'Économie'], group: ['Thought, belief and behaviour'], level: [100, 300], credits: [0.5], daysOff: [1, 5], notBefore: 0, notAfter: 1020,
    minRating: 4.5, maxDifficulty: 2.5, maxHours: 7, noPrereq: true, eligible: true, fits: true, open: true, offered: true, counts: true, req: 'uoft-economics:upper_1', instructor: 'a-b',
  })
  expect(decode(encode(all))).toEqual(all)
  expect(encode(all)).toMatch(/^[\w.~-]+$/)
  expect(encode(NO_FILTERS)).toBe('')
  for (const junk of ['', '~~', 'level', 'level-', 'level-x', 'nope-1', '__proto__-1', 'constructor-1', 'eligible-true', 'minRating-abc', 'daysOff-9', 'text-_zzzzzzzzz_', '%%%'])
    expect(decode(junk), junk).toEqual(NO_FILTERS)
  expect(decode('level-300-x~eligible-1~zz-3')).toEqual(only({ level: [300], eligible: true }))
})

test('quick enough to run on each keystroke', () => {
  const rand = random(5)
  const int = (k: number) => Math.floor(rand() * k)
  const many = Array.from({ length: 60 }, (_, i) => course(`AAX${100 + i}H1`, `Topic ${i} economics`, i % 2 ? 'Economics' : 'Biology', { group: LIVING, ...(i > 20 && { prereq: { course: `AAX${100 + int(20)}H1` } }) }))
  const list = many.flatMap((x) => [0, 1, 2, 3].map((i) => section(`${x.code} ${i < 2 ? 'LEC' : 'TUT'}${i}`, [at((1 + int(5)) as Day, 9 + int(8), 18)], { instructor: 'osei' })))
  const rated = many.flatMap((x) => reviews('osei', x.code, 4, 3, 4))
  const c = context({ plan: many.slice(0, 4).map((x) => planned(x.code, `${x.code} LEC0`, `${x.code} TUT2`)) }, { courses: many, sections: list, reviews: rated })
  const times = ['e', 'economics after 11am that fit my timetable', 'economcs topc'].map((q) => {
    const start = performance.now()
    discover(c, parseIntent(c, q).filters)
    return performance.now() - start
  })
  for (const ms of times) expect(ms).toBeLessThan(50)
})
