import { expect, test } from 'vitest'
import { allocate, audit as full, countable, effect, helps, left, matches, mostUrgent, specific, type Item, type Stage } from '../../src/domain/audit'
import type { Attempt, Degree, Match, Planned, Program, Requirement, University } from '../../src/domain/types'
import { course, random, uni } from './fixtures'

type Credits = Extract<Requirement, { kind: 'credits' }>
const need = (id: string, n: number, match: Match = {}, shared?: boolean): Credits => ({ id, label: id, text: '', kind: 'credits', need: n, match, shared })
const degree = (requirements: Requirement[] = [], more: Partial<Degree> = {}): Degree => ({ id: 'arts', name: 'Arts', school: '', requirements, combinations: [], limits: [], ...more })
const program = (...requirements: Requirement[]): Program => ({ id: 'p', name: 'P', kind: 'major', schools: ['arts'], requirements })
const audit = (uni: University, p: Program, attempts: Attempt[], planned: Planned[]) => full(uni, degree(), [p], attempts, planned)
const done = (code: string, grade = '80'): Attempt => ({ code, grade, status: 'done' })
const now = (code: string): Attempt => ({ code, status: 'now' })
const plan = (code: string) => ({ code, term: 'winter', sections: [] })
const codes = (items: Item[]) => items.map((i) => i.course.code)

const u = uni({ courses: [course('A'), course('B', { exclusions: ['C'] }), course('C'), course('D')] })

test('failed then passed counts once with one plain reason', () => {
  for (const attempts of [[done('A', '30'), done('A')], [done('A'), done('A', '30')], [done('A', '30'), done('A', '40'), done('A')]]) {
    const { items, ignored } = countable(u, attempts, [])
    expect(codes(items)).toEqual(['A'])
    expect(ignored).toEqual([{ code: 'A', why: 'Already counted. Credit counts once.' }])
  }
  expect(countable(u, [done('A', '30'), done('A', '20')], []).ignored).toEqual([{ code: 'A', why: 'Below the pass mark.' }])
})

test('earned beats in progress beats planned for the same or an excluded course', () => {
  expect(countable(u, [now('A'), done('A')], [plan('A')]).items).toMatchObject([{ stage: 'done' }])
  // B names C: no credit for B after C, but C can follow B.
  const { items, ignored } = countable(u, [now('B'), done('C')], [])
  expect(codes(items)).toEqual(['C'])
  expect(ignored[0]).toMatchObject({ code: 'B', why: expect.stringContaining('C') })
  expect(codes(countable(u, [now('C'), done('B')], []).items)).toEqual(['B', 'C'])
})

test('unlisted courses are reported, never counted', () => {
  const a = audit(u, program(need('any', 1)), [done('X')], [])
  expect(a).toMatchObject({ earned: 0, ignored: [{ code: 'X' }], lines: [{ status: 'outstanding' }] })
})

test('stages are kept apart', () => {
  const p = program(need('any', 3))
  const status = (attempts: Attempt[], planned: string[]) => audit(u, p, attempts, planned.map(plan))
  expect(status([done('A'), now('B')], ['D'])).toMatchObject({ earned: 1, now: 1, planned: 1, lines: [{ status: 'planned', done: 1, now: 1, planned: 1 }] })
  expect(status([done('A'), now('B'), now('D')], []).lines[0].status).toBe('in progress')
  expect(status([done('A'), done('B'), done('D')], []).lines[0].status).toBe('completed')
  // A course under way fills the requirement before one that is only planned.
  expect(audit(u, program(need('any', 1)), [now('A')], [plan('D')]).lines[0].status).toBe('in progress')
})

test('a flexible course moves aside for one that fits only one place', () => {
  const p = program(need('wide', 1, { codes: ['A', 'B'] }), need('narrow', 1, { codes: ['A'] }))
  for (const attempts of [[done('A'), done('B')], [done('B'), done('A')]])
    expect(audit(u, p, attempts, []).lines.map((l) => l.status)).toEqual(['completed', 'completed'])
})

test('an exclusive course fills one place; a shared requirement still sees it', () => {
  const p = program(need('x', 1), need('y', 1), need('total', 1, {}, true))
  expect(audit(u, p, [done('A')], []).lines.map((l) => l.done)).toEqual([1, 0, 1])
})

test('planned courses never lower what is already earned', () => {
  const p = program(need('x', 1, { codes: ['A', 'D'] }), need('y', 1, { codes: ['A'] }))
  const earned = (planned: string[]) => audit(u, p, [done('A')], planned.map(plan)).lines.reduce((t, l) => t + l.done, 0)
  expect(earned(['D'])).toBe(earned([]))
})

test('allocation agrees with brute force', () => {
  const rand = random(7)
  const stages: Stage[] = ['done', 'now', 'planned']
  for (let run = 0; run < 300; run++) {
    const items = Array.from({ length: 1 + Math.floor(rand() * 6) }, (_, i): Item =>
      ({ course: course(`C${i}`, { credits: [0.5, 1, 3, 4][Math.floor(rand() * 4)] }), stage: stages[Math.floor(rand() * 3)] }))
    const reqs = ['r0', 'r1', 'r2'].map((id) => need(id, 1 + Math.floor(rand() * 5), { codes: codes(items).filter(() => rand() < 0.6) }))
    const score = (lists: Item[][]) => {
      const total = (s: Stage[]) => reqs.reduce((t, r, n) => t + Math.min(r.need, lists[n].filter((i) => s.includes(i.stage)).reduce((x, i) => x + i.course.credits, 0)), 0)
      return 1000 * total(['done']) + total(stages)
    }
    let best = 0
    const go = (at: number, lists: Item[][]): void => {
      if (at === items.length) return void (best = Math.max(best, score(lists)))
      go(at + 1, lists)
      reqs.forEach((r, n) => { if (r.match.codes!.includes(items[at].course.code)) go(at + 1, lists.map((l, i) => (i === n ? [...l, items[at]] : l))) })
    }
    go(0, [[], [], []])
    const out = allocate(items, reqs)
    expect(score(reqs.map((r) => out.get(r.id)!)), `run ${run}`).toBeCloseTo(best)
    const used = [...out.values()].flat()
    expect(new Set(used).size).toBe(used.length)
  }
})

test('allocation stays quick with 40 courses that fit many places', () => {
  const rand = random(3)
  const items = Array.from({ length: 40 }, (_, i): Item => ({ course: course(`C${i}`, { credits: i % 3 ? 0.5 : 1 }), stage: i < 20 ? 'done' : i < 25 ? 'now' : 'planned' }))
  for (const [chance, each] of [[1, 4], [1, 20], [0.5, 4], [0.5, 8], [0.3, 6]]) {
    const reqs = Array.from({ length: 5 }, (_, i) => need(`r${i}`, each, { codes: codes(items).filter(() => rand() < chance) }))
    const start = performance.now()
    allocate(items, reqs)
    const ms = performance.now() - start

    expect(ms).toBeLessThan(1000)
  }
})

test('spread: normal and alternative patterns', () => {
  const groups = ['1', '2', '3', '4', '5']
  const g = uni({ courses: groups.flatMap((x) => [course(`F${x}`, { group: x }), course(`H${x}`, { group: x, credits: 0.5 })]) })
  const req: Requirement = { id: 's', label: '', text: '', kind: 'spread', groups, each: 1, count: 4, alt: { full: 3, half: 2 } }
  const line = (list: string[], planned: string[] = [], r = req) => audit(g, program(r), list.map((c) => done(c)), planned.map(plan)).lines[0]
  expect(line(['F1', 'F2', 'F3', 'F4']).status).toBe('completed')
  expect(line(['F1', 'F2', 'F3', 'H4', 'H5']).status).toBe('completed')
  expect(line(['F1', 'F2', 'F3', 'H4', 'H5'], [], { ...req, alt: undefined })).toMatchObject({ status: 'outstanding', done: 3 })
  expect(line(['F1', 'F2', 'F3', 'H4'])).toMatchObject({ status: 'outstanding', done: 3 })
  expect(line(['F1', 'F2', 'F3', 'H4'], ['H5'])).toMatchObject({ status: 'planned', done: 3, planned: 1 })
  // Extra credit in one area never stands in for another.
  expect(line(['F1', 'H1', 'F2'])).toMatchObject({ status: 'outstanding', done: 2 })
  const open = line(['F1', 'F2'])
  expect(helps(open, g.courses.find((c) => c.code === 'F3')!)).toBe(true)
  expect(helps(open, g.courses.find((c) => c.code === 'H1')!)).toBe(false)
})

// Version 2: a degree plus any number of programs.
const major = (id: string, ...requirements: Requirement[]): Program => ({ ...program(...requirements), id, name: `${id} major` })
const minor = (id: string): Program => ({ ...major(id), kind: 'minor' })
const abc = uni({ courses: ['A', 'B', 'C', 'D'].map((c) => course(c, { dept: c < 'C' ? 'Econ' : 'Art', school: c === 'D' ? 'other' : 'arts', level: 300 })) })
const total = need('total', 4, {}, true)
const areas: Requirement = { id: 'areas', label: 'Breadth', text: '', kind: 'spread', groups: ['1', '2', '3', '4'], each: 1, count: 4 }

test('the degree is the first group and a course counts once in each group', () => {
  const a = full(abc, degree([total]), [major('X', need('x', 1, { codes: ['A'] }), need('x2', 1, { codes: ['A'] })), major('Y', need('y', 1, { codes: ['A'] }))], [done('A')], [])
  expect(a.groups.map((g) => [g.id, g.kind])).toEqual([['arts', 'degree'], ['X', 'major'], ['Y', 'major']])
  expect(a.lines.map((l) => [l.key, l.group, l.done])).toEqual([['arts:total', 'Arts', 1], ['X:x', 'X major', 1], ['X:x2', 'X major', 0], ['Y:y', 'Y major', 1]])
  expect(a).toMatchObject({ total: 4, earned: 1 })
  expect(full(abc, degree(), [], [], []).total).toBe(0)
})

test('matching can depend on the school', () => {
  expect(abc.courses.filter((c) => matches({ school: 'arts' }, c))).toHaveLength(3)
})

test('sharing between programs warns only past the limit, and changes nothing', () => {
  const codes = { codes: ['A', 'B'] }
  const programs = [major('X', need('x', 2, codes), need('all', 1, {}, true)), major('Y', need('y', 2, codes), need('all', 1, {}, true))]
  const run = (courses: number) => full(abc, degree([need('d', 2, codes)], { shareLimit: { courses, text: 'Ask first.' } }), programs, [done('A')], [plan('B'), plan('C')])
  expect(run(2).warnings).toEqual([])
  expect(run(1).warnings).toEqual([{ id: 'share', text: '2 courses count toward more than one program (A and B), and the limit is 1. Ask first.' }])
  expect(run(1).lines.map((l) => l.status)).toEqual(run(2).lines.map((l) => l.status))
})

test('ceilings: per department, outside the school, and a plain match', () => {
  const run = (limit: Partial<Degree['limits'][number]>, max: number) =>
    full(abc, degree([], { limits: [{ id: 'l', label: 'Limit', text: 'Why.', max, ...limit }] }), [], [done('A'), now('B')], [plan('C'), plan('D')]).warnings
  expect(run({ perDept: true }, 2)).toEqual([])
  expect(run({ perDept: true }, 1).map((w) => w.id)).toEqual(['limit:l:Econ', 'limit:l:Art'])
  expect(run({ outside: true }, 1)).toEqual([])
  expect(run({ outside: true }, 0.5)).toEqual([{ id: 'limit:l', text: 'Limit: you have 1.0 credit and the most that can count is 0.5 credits. Why.' }])
  expect(run({ match: { dept: 'Econ' } }, 1)).toHaveLength(1)
  expect(run({ match: { dept: 'Econ' } }, 2)).toEqual([])
})

test('program mix: accepted, short of one, and unsupported', () => {
  const d = degree([], { combinations: [{ label: 'One specialist', kinds: { specialist: 1 } }, { label: 'Two majors', kinds: { major: 2 } }, { label: 'A major and two minors', kinds: { major: 1, minor: 2 } }] })
  const run = (...p: Program[]) => full(abc, d, p, [], []).warnings
  expect(run(major('X'), major('Y'))).toEqual([])
  expect(run(major('X'), minor('m'), minor('n'))).toEqual([])
  expect(run(major('X'))).toEqual([{ id: 'mix:short', text: 'Your programs do not make up a full degree yet. Still needed: 1 more major, or 2 minors.' }])
  expect(run()[0].text).toContain('1 specialist, or 2 majors, or 1 major and 2 minors.')
  expect(run(major('X'), major('Y'), minor('m'))[0]).toMatchObject({ id: 'mix:unsupported', text: expect.stringContaining('(2 majors and 1 minor). Accepted: One specialist; Two majors;') })
  expect(full(abc, degree(), [major('X')], [], []).warnings).toEqual([])
})

test('urgent: named courses, then a department, then breadth, never totals', () => {
  const [upper, dept, named] = [need('upper', 9, { minLevel: 300 }, true), need('dept', 1, { dept: 'Art' }), need('named', 1, { codes: ['A'] })]
  const urgent = (attempts: Attempt[], ...reqs: Requirement[]) => mostUrgent(full(abc, degree([total, upper, areas]), [major('X', ...reqs)], attempts, []))?.key
  expect(urgent([], dept, named)).toBe('X:named')
  expect(urgent([done('A')], dept, named)).toBe('X:dept')
  expect(urgent([done('A'), done('C')], dept, named)).toBe('arts:areas')
  const only = full(abc, degree([total, upper]), [], [], [])
  expect(mostUrgent(only)).toBeUndefined()
  expect(only.lines.map(specific)).toEqual([false, false])
  expect(left(only.lines[0])).toBe(4)
  expect(left(full(abc, degree([need('one', 1, {}, true)]), [], [done('A'), done('B')], []).lines[0])).toBe(0)
})

test('effect names the most meaningful change', () => {
  const g = uni({ courses: ['1', '2', '3'].map((x) => course(`F${x}`, { group: x })).concat(course('A'), course('B')) })
  const x = major('X', need('Theory', 1, { codes: ['A'] }))
  const run = (planned: string[], programs = [x], attempts: Attempt[] = []) => full(g, degree([total, areas]), programs, attempts, planned.map(plan))
  expect(effect(run(['F1', 'F2']), run(['F1', 'F2', 'F3']))).toBe('Breadth: 3 of 4 areas.')
  expect(effect(run([]), run(['A']))).toBe('Theory is now fully planned.')
  expect(effect(run(['A']), run([]))).toBe('Theory is no longer fully planned.')
  expect(effect(run(['A']), run(['F1']))).toBe('Theory is no longer fully planned. Breadth: 1 of 4 areas.')
  expect(effect(run(['A']), run([], [x], [done('A')]))).toBe('Theory is now complete.')
  expect(effect(run([]), run(['B']))).toBe('1 credit added to your total.')
  expect(effect(run(['B']), run([]))).toBe('1 credit removed from your total.')
  expect(effect(run(['B']), run([], [x], [done('B')]))).toBe('You now have 1 credit earned.')
  expect(effect(run(['A']), run(['A']))).toBe('')
  // The same label in two programs says which one it means.
  const twice = [x, { ...x, id: 'Y', name: 'Y major' }]
  expect(effect(run([], twice), run(['A'], twice))).toBe('Theory for X major and Theory for Y major are now fully planned.')
})

test('effect with no audit or other programs', () => {
  const [one, two] = [full(abc, degree(), [major('X')], [], []), full(abc, degree(), [major('Y')], [], [])]
  expect(effect(null, null)).toBe('')
  expect(effect(null, one)).toBe('Your plan is now checked against Arts and X major.')
  expect(effect(one, null)).toBe('Your plan is no longer checked against Arts and X major.')
  expect(effect(one, two)).toBe('Your plan is now checked against Y major. It is no longer checked against X major.')
})
