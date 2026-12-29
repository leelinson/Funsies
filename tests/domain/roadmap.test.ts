import { expect, test } from 'vitest'
import { audit } from '../../src/domain/audit'
import type { Context } from '../../src/domain/context'
import { carried, chain, compareScenarios, offering, planIssues, project, runs } from '../../src/domain/roadmap'
import type { Course, Degree, Planned, Profile, Program, Term, University } from '../../src/domain/types'
import { at, course, section, uni } from './fixtures'

const term = (id: string, season: Term['season'], start: string, end: string, published = false): Term => ({ id, name: id, season, start, end, published })
const terms = [
  term('w1', 'winter', '2027-01-11', '2027-04-09', true), term('s1', 'summer', '2027-05-03', '2027-08-13'),
  term('f2', 'fall', '2027-09-07', '2027-12-07'), term('w2', 'winter', '2028-01-10', '2028-04-07'),
  term('f3', 'fall', '2028-09-07', '2028-12-07'),
]
const c = (code: string, more: Partial<Course> = {}) => course(code, { school: 'arts', seasons: ['fall', 'winter', 'summer'], ...more })
const degree: Degree = {
  id: 'arts', name: 'Arts', school: '', combinations: [], limits: [],
  requirements: [
    { id: 'total', label: 'Total credits', text: '', kind: 'credits', need: 4, match: {}, shared: true },
    { id: 'gpa', label: 'Minimum GPA', text: '', kind: 'manual' },
  ],
}
const major: Program = { id: 'm', name: 'Major', kind: 'major', schools: ['arts'], requirements: [{ id: 'core', label: 'Core', text: '', kind: 'credits', need: 1, match: { codes: ['A'] } }] }
const make = (courses: Course[], more: Partial<University> = {}) =>
  uni({ terms, courses, load: { usual: 1, max: 2, summerMax: 1 }, degrees: [degree], programs: [major], sections: courses.map((x) => section(`${x.code} LEC1`, [at(1, 9, 10)], { term: 'w1' })), ...more })
const put = (code: string, t: string, more: Partial<Planned> = {}): Planned => ({ code, term: t, sections: [], ...more })
const ctx = (u: University, more: Partial<Profile> = {}): Context => {
  const profile: Profile = {
    degree: 'arts', programs: [], attempts: [], complete: true, saved: [], name: 'Main plan', plan: [], away: [], scenarios: [], variations: [], blocks: [],
    prefs: { daysOff: [], notBefore: null, notAfter: null, maxGap: null, avoidFull: false, travel: true, instructors: [] }, term: 'w1', pace: 1, reviews: [], ...more,
  }
  return { uni: u, profile, term: u.terms[0], audit: audit(u, degree, u.programs.filter((p) => profile.programs.includes(p.id)), profile.attempts, profile.plan) }
}
const issues = (u: University, plan: Planned[], more: Partial<Profile> = {}) => planIssues(ctx(u, { plan, ...more }))

const base = make([c('A'), c('B', { prereq: { course: 'A' } }), c('C', { exclusions: ['A'] }), c('D')])

test('prerequisites: right order is quiet, same term and wrong order move later', () => {
  expect(issues(base, [put('A', 'w1'), put('B', 'f2')])).toEqual([])
  expect(issues(base, [put('A', 'f2'), put('B', 'f2')])).toMatchObject([
    { id: 'prereq:B:f2', code: 'B', term: 'f2', tone: 'bad', kind: 'prereq', text: 'B needs A finished first. In this plan that is not done before f2 starts.', fix: { label: 'Move B to w2', moveTo: 'w2' } }])
  expect(issues(base, [put('A', 'f3'), put('B', 'f2')])[0].fix).toEqual({ label: 'Remove B', remove: true })
})

test('prerequisites: missing is bad, not in a partial history is only worth checking', () => {
  expect(issues(base, [put('B', 'f2')])).toMatchObject([{ tone: 'bad', text: 'B is missing a prerequisite. A: not in your history.', fix: { remove: true } }])
  const [unsure] = issues(base, [put('B', 'f2')], { complete: false })
  expect(unsure).toMatchObject({ tone: 'info', kind: 'prereq' })
  expect(unsure.fix).toBeUndefined()
  expect(issues(base, [put('B', 'f2'), put('A', 'f2')], { complete: false })).toMatchObject([{ tone: 'warn', fix: { moveTo: 'w2' } }])
  expect(issues(base, [put('B', 'f2')], { attempts: [{ code: 'A', status: 'now' }] })).toEqual([])
  const deep = make([c('E', { prereq: { all: [{ course: 'X' }, { any: [{ course: 'Y', min: '70' }, { manual: 'Ask the department.' }] }] } })])
  expect(issues(deep, [put('E', 'f2')])[0].text).toBe('E is missing a prerequisite. X: not in your history and (Y, at least 70: not in your history or Ask the department).')
})

test('a move that breaks a later course is not offered', () => {
  const u = make([c('A'), c('B', { prereq: { course: 'A' } }), c('Z', { prereq: { course: 'B' } })])
  expect(issues(u, [put('A', 'f2'), put('B', 'f2'), put('Z', 'w2')]).find((i) => i.code === 'B')?.fix).toBeUndefined()
})

test('exclusions and courses already taken', () => {
  expect(issues(base, [put('A', 'w1'), put('C', 'f2')])).toMatchObject([{ id: 'exclusion:C:f2', tone: 'bad', text: 'C overlaps A, so it earns no extra credit.', fix: { label: 'Remove C', remove: true } }])
  for (const [status, word] of [['done', 'completed'], ['now', 'in progress']] as const)
    expect(issues(base, [put('A', 'f2')], { attempts: [{ code: 'A', status }] })).toMatchObject([{ kind: 'taken', tone: 'warn', text: expect.stringContaining(word), fix: { remove: true } }])
  // Planning a failed course again is a normal thing to do.
  expect(issues(base, [put('A', 'f2')], { attempts: [{ code: 'A', status: 'done', grade: '30' }] })).toEqual([])
})

test('too many credits: summer has its own limit and locked courses stay', () => {
  const plan = [put('A', 'f2'), put('B', 'w2'), put('D', 's1')]
  expect(issues(base, plan)).toEqual([])
  const u = make(['P', 'Q', 'R', 'S'].map((x) => c(x)))
  expect(issues(u, [put('P', 's1'), put('Q', 's1')])).toMatchObject([{ kind: 'overload', code: 'Q', text: 's1 has 2.0 credits. The most without special permission is 1.0 credit.', fix: { label: 'Move Q to f2', moveTo: 'f2' } }])
  expect(issues(u, [put('P', 'f2'), put('Q', 'f2'), put('R', 'f2', { locked: true })])).toMatchObject([{ id: 'overload:f2', code: 'Q', fix: { moveTo: 'w2' } }])
  // Two courses over: no single step helps.
  expect(issues(u, ['P', 'Q', 'R', 'S'].map((x) => put(x, 'f2')))[0].fix).toBeUndefined()
  // The next term is full already, so the course skips it.
  const more = make(['P', 'Q', 'R', 'S', 'T'].map((x) => c(x)))
  expect(issues(more, [put('P', 'f2'), put('Q', 'f2'), put('R', 'f2'), put('S', 'w2'), put('T', 'w2')])[0].fix?.moveTo).toBe('f3')
})

test('offering and season issues', () => {
  const fall = c('F', { seasons: ['fall'] })
  const u = make([fall, c('G')], { sections: [section('G LEC1', 'tba', { term: 'w1', status: 'cancelled' })] })
  expect(terms.map((t) => offering(u, fall, t))).toEqual(['unusual', 'unusual', 'usual', 'unusual', 'usual'])
  expect(offering(u, u.courses[1], terms[0])).toBe('unusual')
  expect(offering(base, base.courses[0], terms[0])).toBe('confirmed')
  expect(issues(u, [put('F', 'w2')])).toMatchObject([{ kind: 'season', text: 'F usually runs in fall, not in winter.', fix: { moveTo: 'f3' } }])
  expect(issues(u, [put('G', 'w1')])[0].text).toBe('G has no sections in w1.')
})

test('a full-year course loads both terms and is finished only after the second', () => {
  const dated = section('L LEC1', [at(1, 9, 10)], { term: 'f2', to: '2028-04-07', from: '2027-09-07' })
  const u = make([c('L'), c('Y1Y1'), c('N', { prereq: { course: 'L' } }), c('H'), c('I')], { sections: [dated] })
  expect(runs(u, put('L', 'f2'))).toEqual(['f2', 'w2'])
  expect(runs(u, put('Y1Y1', 'f2'))).toEqual(['f2', 'w2'])
  expect(runs(u, put('Y1Y1', 's1'))).toEqual(['s1'])
  expect(runs({ ...u, id: 'nyu' }, put('Y1Y1', 'f2'))).toEqual(['f2'])
  expect(runs(u, put('H', 'f2'))).toEqual(['f2'])
  expect(runs(u, put('H', 'gone'))).toEqual([])
  expect(issues(u, [put('L', 'f2'), put('N', 'w2')])).toMatchObject([{ kind: 'prereq', code: 'N', fix: { moveTo: 'f3' } }])
  expect(issues(u, [put('L', 'f2'), put('N', 'f3')])).toEqual([])
  // 1 + 0.5 + 0.5 fits a limit of 2; one more does not.
  expect(issues(u, [put('L', 'f2'), put('Y1Y1', 'f2'), put('H', 'f2')])).toEqual([])
  expect(issues(u, [put('L', 'f2'), put('Y1Y1', 'f2'), put('H', 'w2'), put('I', 'w2')])).toMatchObject([{ kind: 'overload', term: 'w2', text: expect.stringContaining('3.0 credits') }])
})

test('chain: each prerequisite course once, and what it opens', () => {
  const u = make([c('A'), c('B', { prereq: { any: [{ course: 'A' }, { all: [{ course: 'A', min: '70' }, { manual: 'Ask' }] }] } }), c('E', { prereq: { n: 1, of: [{ course: 'B' }] } })])
  expect(chain(u, 'B')).toEqual({ needs: ['A'], unlocks: ['E'] })
  expect(chain(u, 'none')).toEqual({ needs: [], unlocks: [] })
})

test('projection uses free room in main terms only', () => {
  const p = project(ctx(base, { attempts: [{ code: 'A', status: 'done' }], plan: [put('D', 'f2')] }))!
  // One earned, one planned in f2, two left: w1 and w2 have room, summer is not used.
  expect(p).toMatchObject({ remaining: 2, perTerm: 1, text: 'Estimated finish: w2, at 1.0 credit a term.' })
  expect(p.term?.id).toBe('w2')
  expect(p.caveats).toEqual(['This assumes you pass everything in progress and planned.', "Pathway can't check: Minimum GPA."])
})

test('projection past the list, already there, and impossible', () => {
  const half = project(ctx(base, { pace: 0.5 }))!
  expect(half.term).toBeNull()
  expect(half.text).toBe('At 0.5 credits a term, you would need about 4 more terms after f3. That is beyond the planning window.')
  const u = make(['A', 'B', 'C', 'D'].map((x) => c(x)))
  const all = u.courses.map((x) => ({ code: x.code, status: 'done' as const }))
  expect(project(ctx(u, { attempts: all }))).toMatchObject({ term: null, remaining: 0, text: expect.stringContaining('already reach') })
  // The last planned course still has to end.
  expect(project(ctx(u, { attempts: all.slice(1), plan: [put('A', 'f3')] }))).toMatchObject({ remaining: 0, term: { id: 'f3' } })
  expect(project({ ...ctx(u), audit: null })).toBeNull()
})

test('projection says when specific requirements are still open', () => {
  expect(project(ctx(base, { programs: ['m'] }))!.caveats[0]).toMatch(/^Still to plan: Core\./)
})

test('comparing plans keeps each one apart, with or without a degree', () => {
  const context = ctx(base, {
    programs: ['m'], plan: [put('A', 'w1')], attempts: [{ code: 'D', status: 'done' }],
    scenarios: [{ id: 's', name: 'Other', degree: 'arts', programs: ['m'], plan: [put('D', 'f2')], away: [] }, { id: 'n', name: 'None', degree: null, programs: [], plan: [put('A', 'f2')], away: [] }],
  })
  const before = structuredClone(context.profile)
  const [active, other, none] = compareScenarios(context)
  expect(active).toMatchObject({ scenario: { id: 'active', name: 'Main plan', active: true }, addedCredits: 1, outstanding: [], courses: ['A'] })
  expect(other).toMatchObject({ scenario: { id: 's', active: false }, addedCredits: 0, courses: ['D'], outstanding: [{ key: 'm:core' }] })
  expect(none).toMatchObject({ audit: null, projection: null, addedCredits: 1, outstanding: [] })
  expect(context.profile).toEqual(before)
})

test('the second half of a full-year course in progress takes up room, and time away takes a term out', () => {
  const u = make([c('A'), c('LY1')], { id: 'uoft' })
  const now = [{ code: 'LY1', status: 'now' as const, term: 'Fall 2026' }]
  expect(carried(u, now, 'w1')).toEqual([{ attempt: now[0], credits: 0.5 }])
  expect(carried(u, now, 'w2')).toEqual([])
  expect(carried(u, [{ ...now[0], status: 'done' }], 'w1')).toEqual([])
  // 3 credits left: w1 has half its room, then f2, w2 and f3.
  expect(project(ctx(u, { attempts: now }))!.term!.id).toBe('f3')
  expect(project(ctx(u, { attempts: now, pace: 2 }))!.term!.id).toBe('f2')
  const away = project(ctx(u, { attempts: now, pace: 2, away: ['f2'] }))!
  expect(away.term!.id).toBe('w2')
  expect(away.caveats).toContain('This leaves out terms you marked as time away: f2.')
})
