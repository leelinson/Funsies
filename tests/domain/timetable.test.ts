import { expect, test } from 'vitest'
import type { Context } from '../../src/domain/context'
import { check, clash, clock, explain, generate, hitsBlock, linked, measure, missed, running, sets, swaps, walkMinutes, weekParity } from '../../src/domain/timetable'
import type { Block, Day, Planned, Prefs, Profile, Review, Section, University } from '../../src/domain/types'
import { at, random, section, uni as base } from './fixtures'

/** Best of three, so other work on the machine doesn't fail a speed limit. */
const quickest = (run: () => unknown) => Math.min(...[1, 2, 3].map(() => { const start = performance.now(); run(); return performance.now() - start }))
const prefs: Prefs = { daysOff: [], notBefore: null, notAfter: null, maxGap: null, avoidFull: false, travel: true, instructors: [] }
const uni = (more: Partial<University> = {}) => base({
  places: [{ id: 'hart', name: 'Hart Annex', area: 'west' }, { id: 'reed', name: 'Reed Hall', area: 'west' }, { id: 'sable', name: 'Sable Hall', area: 'east' }],
  walk: { 'east|west': 15 }, walkWithin: 5, reviews: [], ...more,
})
const { terms } = uni()
const plan = (code: string, more: Partial<Planned> = {}): Planned => ({ code, term: 'fall', sections: [], ...more })
const lock = (code: string, ...sections: string[]) => plan(code, { sections, locked: true })
const context = (more: Partial<University>, profile: Partial<Profile>, term = 'fall'): Context => {
  const u = uni(more)
  return {
    uni: u, term: u.terms.find((t) => t.id === term)!, audit: null,
    profile: { degree: null, programs: [], attempts: [], complete: true, saved: [], name: '', plan: [], away: [], scenarios: [], variations: [], blocks: [], prefs, term, pace: 2, reviews: [], ...profile },
  }
}
const hit = (a: Section, b: Section) => {
  expect(clash(a, b, terms)).toBe(clash(b, a, terms))
  return clash(a, b, terms)
}
const want = (...codes: string[]) => codes.map((code) => plan(code))
const gen = (sections: Section[], wanted = want(...new Set(sections.map((s) => s.course))), blocks: Block[] = [], p: Partial<Prefs> = {}, limit?: number) =>
  generate(context({ sections }, { plan: wanted, blocks, prefs: { ...prefs, ...p } }), { limit })
const labels = (r: ReturnType<typeof generate>) => r.fixes.map((f) => f.label)
const ids = (r: ReturnType<typeof generate>) => r.schedules.map((s) => s.sections.map((x) => x.id).sort())
const block = (label: string, day: Day, from: number, to: number): Block => ({ id: label, label, days: [day], start: from * 60, end: to * 60 })

test('overlap, touching and other days', () => {
  const a = section('A LEC1', [at(1, 9, 11)])
  expect(hit(a, section('B LEC1', [at(1, 10, 12)]))).toBe(true)
  expect(hit(a, section('B LEC1', [at(1, 11, 12)]))).toBe(false)
  expect(hit(a, section('B LEC1', [at(2, 9, 11)]))).toBe(false)
  expect(hit(a, section('B LEC1', [at(1, 9, 11)], { term: 'winter' }))).toBe(false)
})

test('alternating weeks', () => {
  const odd = section('A LAB1', [at(1, 9, 11, 'odd')])
  expect(hit(odd, section('B LAB1', [at(1, 9, 11, 'even')]))).toBe(false)
  expect(hit(odd, section('B LAB1', [at(1, 9, 11, 'odd')]))).toBe(true)
  expect(hit(odd, section('B LEC1', [at(1, 9, 11)]))).toBe(true)
  // The shared range holds one Monday only, so just one parity meets.
  const oneDay = section('B LEC1', [at(1, 9, 11)], { from: '2026-09-14', to: '2026-09-14' })
  const parity = weekParity(Date.parse('2026-09-14'))
  expect(hit(section('A LAB1', [at(1, 9, 11, parity)]), oneDay)).toBe(true)
  expect(hit(section('A LAB1', [at(1, 9, 11, parity === 'odd' ? 'even' : 'odd')]), oneDay)).toBe(false)
  // Parity keeps alternating over New Year.
  expect(weekParity(Date.parse('2026-12-28'))).not.toBe(weekParity(Date.parse('2027-01-04')))
  expect(weekParity(Date.parse('2026-12-28'))).toBe(weekParity(Date.parse('2027-01-03')))
})

test('date ranges', () => {
  const first = section('A LEC1', [at(1, 9, 11)], { to: '2026-10-16' })
  expect(hit(first, section('B LEC1', [at(1, 9, 11)], { from: '2026-10-17' }))).toBe(false)
  // Overlapping ranges that share no Monday.
  expect(hit(first, section('B LEC1', [at(1, 9, 11)], { from: '2026-10-13' }))).toBe(false)
  expect(hit(first, section('B LEC1', [at(1, 9, 11)], { from: '2026-10-12' }))).toBe(true)
  const year = section('Y LEC1', [at(1, 10, 12)], { from: '2026-09-08', to: '2027-04-09' })
  expect(hit(year, section('B LEC1', [at(1, 9, 11)]))).toBe(true)
  expect(hit(year, section('B LEC1', [at(1, 9, 11)], { term: 'winter' }))).toBe(true)
})

test('tba is listed as unknown, async is not', () => {
  const r = gen([section('A LEC1', 'tba'), section('B LEC1', 'async'), section('C LEC1', [at(1, 9, 10)])])
  expect(r.schedules[0]).toMatchObject({ unknown: ['A LEC1'], metrics: { days: 1, earliest: 540, latest: 600 } })
  expect(gen([section('B LEC1', 'async')]).schedules[0].metrics).toEqual({ days: 0, earliest: null, latest: null, gaps: 0 })
})

test('cancelled and full sections', () => {
  const list = [section('A LEC1', [at(1, 9, 10)], { status: 'cancelled' }), section('A LEC2', [at(2, 9, 10)], { status: 'full' })]
  expect(ids(gen(list))).toEqual([['A LEC2']])
  expect(gen(list, undefined, [], { avoidFull: true })).toMatchObject({ schedules: [], complete: true, problems: ['No available section of A fits on its own.'] })
  // A whole component cancelled leaves the course incomplete, not lighter.
  expect(gen([section('A LEC1', [at(1, 9, 10)]), section('A TUT1', [at(2, 9, 10)], { status: 'cancelled' })]).schedules).toEqual([])
})

test('links work from either side', () => {
  const base = [section('A LEC1', [at(1, 9, 10)]), section('A LEC2', [at(2, 9, 10)]), section('A TUT1', [at(3, 9, 10)]), section('A TUT2', [at(4, 9, 10)])]
  const locked = [lock('A', 'A LEC1')]
  const link = (id: string, links: string[]) => base.map((s) => (s.id === id ? { ...s, links } : s))
  for (const r of [gen(link('A LEC1', ['TUT2']), locked), gen(link('A TUT1', ['LEC2']), locked)])
    for (const s of ids(r)) expect(s).toEqual(['A LEC1', 'A TUT2'])
})

test('a link that names only tutorials leaves labs free', () => {
  const list = [section('A LEC1', [at(1, 9, 10)], { links: ['TUT1'] }), section('A TUT1', [at(2, 9, 10)]), section('A TUT2', [at(3, 9, 10)]), section('A LAB1', [at(4, 9, 10)])]
  expect(ids(gen(list))).toEqual([['A LAB1', 'A LEC1', 'A TUT1']])
  expect(linked(list[0], list[3], list)).toBe(true)
  expect(linked(list[0], list[2], list)).toBe(false)
  // A linked section that was cancelled is still required.
  expect(gen(list.map((s) => (s.code === 'TUT1' ? { ...s, status: 'cancelled' as const } : s))).schedules).toEqual([])
})

test('locks hold, and unlocking is offered when it helps', () => {
  const list = [section('A LEC1', [at(1, 9, 10)]), section('A LEC2', [at(2, 9, 10)]), section('B LEC1', [at(1, 9, 10)])]
  expect(ids(gen(list, [lock('A', 'A LEC1')]))).toEqual([['A LEC1']])
  const r = gen(list, [lock('A', 'A LEC1'), ...want('B')])
  expect(r).toMatchObject({ schedules: [], complete: true, problems: ['A and B overlap in every combination your locks and busy times allow.'] })
  expect(labels(r)).toEqual(['Unlock A', 'Remove A', 'Remove B'])
})

test('blocks: touching is fine, overlap is not, freeing one is offered', () => {
  const a = section('A LEC1', [at(1, 9, 10)])
  expect(hitsBlock(a, [block('Gym', 1, 10, 11), block('Bus', 1, 8, 9)])).toBeUndefined()
  const r = gen([a], undefined, [block('Gym', 2, 9, 10), block('Work', 1, 9, 12)])
  expect(r).toMatchObject({ schedules: [], problems: ['No available section of A fits on its own.'] })
  expect(labels(r)).toEqual(['Free up "Work"'])
  // Two busy times in the way: no single change works, so none is claimed.
  expect(gen([a], undefined, [block('Gym', 1, 9, 10), block('Work', 1, 9, 12)]).fixes).toEqual([])
})

test('a course with no published sections is never dropped quietly', () => {
  const r = gen([section('A LEC1', [at(1, 9, 10)])], want('A', 'B'))
  expect(r).toMatchObject({ schedules: [], problems: ['B has no published sections this term.'] })
  expect(labels(r)).toEqual(['Remove B'])
})

test('empty input', () => {
  expect(gen([], [])).toEqual({ schedules: [], complete: true, fixes: [], problems: ['Add a course first.'] })
})

test('names tell the truth: the latest start wins over smaller gaps', () => {
  const list = [section('A LEC1', [at(1, 9, 20)]), section('A LEC2', [{ day: 1, start: 541, end: 601 }]), section('B LEC1', [at(1, 20, 21)])]
  const r = gen(list)
  expect(r.schedules.find((s) => /latest starts/i.test(s.name))!.metrics.earliest).toBe(541)
})

test('preferences rank first and misses are reported', () => {
  const list = [section('A LEC1', [at(5, 9, 10)]), section('A LEC2', [at(1, 8, 9)]), section('A LEC3', [at(2, 9, 10)])]
  expect(ids(gen(list, undefined, [], { daysOff: [5], notBefore: 540 }))).toEqual([['A LEC3']])
  expect(gen(list.slice(0, 2), undefined, [], { daysOff: [5], notBefore: 540 }).schedules.flatMap((s) => s.misses).sort())
    .toEqual(expect.arrayContaining(['Starts before 9 AM']))
})

test('measure and clock', () => {
  expect(measure([section('A LEC1', [at(1, 9, 12)]), section('B LEC1', [at(1, 10, 11), at(1, 14, 15)])])).toEqual({ days: 1, earliest: 540, latest: 900, gaps: 120 })
  expect([0, 720, 785, 1440].map(clock)).toEqual(['12 AM', '12 PM', '1:05 PM', '12 AM'])
})

test('agrees with brute force on small inputs, and never returns a clash', () => {
  const rand = random(11)
  const int = (n: number) => Math.floor(rand() * n)
  let fitted = 0
  for (let run = 0; run < 250; run++) {
    const list: Section[] = []
    for (const c of ['A', 'B', 'C']) for (const comp of ['LEC', 'TUT']) for (let i = 1; i <= 1 + int(3); i++) {
      const start = 9 + int(4)
      const meetings = rand() < 0.05 ? 'tba' as const : [at((1 + int(3)) as Day, start, start + 1 + int(2), rand() < 0.2 ? 'odd' : undefined)]
      list.push(section(`${c} ${comp}${i}`, meetings, comp === 'LEC' && rand() < 0.3 ? { links: ['TUT1'] } : {}))
    }
    const slots = ['A', 'B', 'C'].flatMap((c) => ['LEC', 'TUT'].map((k) => list.filter((s) => s.course === c && s.comp === k)))
    const valid = slots.reduce<Section[][]>((sets, slot) => sets.flatMap((set) => slot.filter((s) => set.every((x) => linked(x, s) && !clash(x, s, terms))).map((s) => [...set, s])), [[]])
    const p = { notBefore: 600 }
    const r = gen(list, undefined, [], p)
    expect(r.complete).toBe(true)
    expect(r.schedules.length > 0, `run ${run}`).toBe(valid.length > 0)
    if (!valid.length) continue
    fitted++
    for (const s of r.schedules) for (const x of s.sections) for (const y of s.sections) expect(clash(x, y, terms)).toBe(false)
    const best = Math.min(...valid.filter((v) => v.filter((s) => s.meetings === 'tba').length === Math.min(...valid.map((x) => x.filter((s) => s.meetings === 'tba').length))).map((v) => (v.some((s) => Array.isArray(s.meetings) && s.meetings.some((m) => m.start < 600)) ? 1 : 0)))
    const tba = (v: Section[]) => v.filter((s) => s.meetings === 'tba').length
    const least = Math.min(...valid.map(tba))
    const top = valid.filter((v) => tba(v) === least).filter((v) => (v.some((s) => Array.isArray(s.meetings) && s.meetings.some((m) => m.start < 600)) ? 1 : 0) === best).map(measure)
    const named = (n: RegExp) => r.schedules.find((s) => n.test(s.name))!.metrics
    expect(named(/most compact/i).days, `run ${run}`).toBe(Math.min(...top.map((m) => m.days)))
    expect(named(/smallest gaps/i).gaps, `run ${run}`).toBe(Math.min(...top.map((m) => m.gaps)))
    expect(named(/latest starts/i).earliest, `run ${run}`).toBe(Math.max(...top.map((m) => m.earliest ?? 1440)))
    expect(named(/earliest finish/i).latest, `run ${run}`).toBe(Math.min(...top.map((m) => m.latest ?? 0)))
  }
  expect(fitted).toBeGreaterThan(50)
})

/** Six courses, 4 lectures of two meetings and 12 tutorials each. */
const big = (seed: number, hours = 9) => {
  const rand = random(seed)
  const int = (n: number) => Math.floor(rand() * n)
  return ['A', 'B', 'C', 'D', 'E', 'F'].flatMap((c) => [
    ...Array.from({ length: 4 }, (_, i) => { const [d, h] = [1 + int(3), 9 + int(hours)]; return section(`${c} LEC${i}`, [at(d as Day, h, h + 1), at((d + 2) as Day, h, h + 1)]) }),
    ...Array.from({ length: 12 }, (_, i) => { const h = 9 + int(hours); return section(`${c} TUT${i}`, [at((1 + int(5)) as Day, h, h + 1)]) }),
  ])
}

test('a full load with every preference on stays quick', () => {
  const places = ['hart', 'reed', 'sable', undefined]
  const reviews = people.flatMap((x, i) => [1, 2, 3].map((n) => review(x.id, n + i)))
  for (const hours of [9, 6, 4]) for (let seed = 0; seed < 4; seed++) {
    const sections = big(seed, hours).map((s, i) => ({ ...s, place: places[i % 4], instructor: ['x', 'y', undefined][i % 3] }))
    const ctx = context({ sections, reviews, instructors: people }, { plan: want('A', 'B', 'C', 'D', 'E', 'F'), prefs: { ...prefs, daysOff: [5], notBefore: 600, notAfter: 960, maxGap: 60, instructors: ['x'] } })
    expect(quickest(() => generate(ctx))).toBeLessThan(150)
  }
})

test('a full load stays quick, and a cut-short search says so', () => {
  gen(big(99))
  for (const hours of [9, 6, 5, 4, 3, 1]) for (let seed = 0; seed < 4; seed++) {
    expect(quickest(() => gen(big(seed, hours), undefined, [block('Work', 1, 9, 10), block('Gym', 3, 9, 10)]))).toBeLessThan(150)
  }
  expect(gen(big(1), undefined, [], {}, 20)).toMatchObject({ complete: false })
  expect(gen(big(1), undefined, [], {}, 2)).toMatchObject({ complete: false, schedules: [], problems: [] })
})

const review = (instructor: string, overall: number, more: Partial<Review> = {}): Review =>
  ({ id: `${instructor}${overall}${Math.random()}`, instructor, course: 'A', term: 'Fall 2025', overall, difficulty: 3, again: true, tags: [], date: '2026-01-01', source: 'demo', ...more })
const people = ['x', 'y'].map((id) => ({ id, name: `Prof ${id.toUpperCase()}`, title: '', dept: '', taught: {} }))
const year = { from: '2026-09-08', to: '2027-04-09' }

test('a break shorter than the walk is tight, not an overlap', () => {
  const a = section('A LEC1', [at(1, 9, 10)], { place: 'hart' })
  const b = section('B LEC1', [{ day: 1, start: 610, end: 660 }], { place: 'sable' })
  const ctx = context({ sections: [a, b] }, { plan: [plan('A', { sections: [a.id] })] })
  const fit = check(ctx, b)
  expect(fit).toMatchObject({ overlaps: [], tight: [{ need: 15, have: 10, day: 1 }], unknown: false, ok: false })
  expect(explain(ctx.uni, fit)).toBe('Only 10 minutes to get from Hart Annex to Sable Hall')
  // Direction follows the clock, whichever one is being checked.
  expect(explain(ctx.uni, check(ctx, a, [b]))).toBe('Only 10 minutes to get from Hart Annex to Sable Hall')
  expect(explain(ctx.uni, check(ctx, { ...b, meetings: [at(1, 10, 11)] }))).toBe('No time to get from Hart Annex to Sable Hall')
  expect(check(ctx, { ...b, meetings: [{ day: 1, start: 615, end: 660 }] }).ok).toBe(true)
  expect(check({ ...ctx, uni: { ...ctx.uni, endsEarly: 5 } }, b).ok).toBe(true)
  expect(check({ ...ctx, profile: { ...ctx.profile, prefs: { ...prefs, travel: false } } }, b)).toMatchObject({ tight: [], ok: true })
  // Alternating weeks never share a day.
  expect(check(ctx, { ...b, meetings: [{ day: 1, start: 610, end: 660, weeks: 'odd' }] }, [{ ...a, meetings: [at(1, 9, 10, 'even')] }]).tight).toEqual([])
})

test('walks: same place, same area, and unknown stays unknown', () => {
  const s = (place?: string) => section('A LEC1', 'async', { place })
  expect([['hart', 'hart'], ['hart', 'reed'], ['sable', 'hart'], ['hart', undefined], ['hart', 'nowhere']].map(([a, b]) => walkMinutes(uni(), s(a), s(b)))).toEqual([0, 5, 15, null, null])
  expect(walkMinutes(uni({ walk: {} }), s('hart'), s('sable'))).toBeNull()
})

test('check names overlaps, busy times and unknown times', () => {
  const a = section('A LEC1', [at(1, 9, 11)])
  const ctx = context({ sections: [a, section('B LEC1', [at(1, 10, 12)])] }, { plan: [plan('A', { sections: [a.id] })], blocks: [block('Work', 2, 9, 12)] })
  const say = (s: Section) => explain(ctx.uni, check(ctx, s))
  expect(say(section('B LEC1', [at(1, 10, 12)]))).toBe('Overlaps A LEC1')
  expect(say(section('B LEC1', [at(2, 10, 12)]))).toBe('Overlaps Work')
  expect(say(section('B LEC1', [at(1, 10, 12), at(2, 10, 12)]))).toBe('Overlaps A LEC1 and Work')
  expect(say(section('B LEC1', [at(3, 10, 12)]))).toBe('')
  expect(check(ctx, section('B LEC1', 'tba'))).toMatchObject({ unknown: true, ok: false })
  // The course's own current sections are not in its way.
  expect(check(ctx, section('A LEC2', [at(1, 9, 11)])).ok).toBe(true)
})

test('a full-year course from an earlier term is still running and stays fixed', () => {
  const y = section('Y LEC1', [at(1, 9, 11)], year)
  const list = [y, section('Y LEC2', [at(5, 9, 11)], year), section('B LEC1', [at(1, 10, 12)], { term: 'winter' }), section('B LEC2', [at(2, 10, 12)], { term: 'winter' })]
  const planned = [plan('Y', { sections: ['Y LEC1'] }), plan('B', { term: 'winter' })]
  const ctx = context({ sections: list }, { plan: planned }, 'winter')
  expect(running(ctx.uni, ctx.profile, 'winter').map((s) => s.id)).toEqual(['Y LEC1'])
  expect(running(ctx.uni, ctx.profile, 'winter', 'Y')).toEqual([])
  expect(ids(generate(ctx))).toEqual([['B LEC2', 'Y LEC1']])
  const stuck = generate(context({ sections: list.slice(0, 3) }, { plan: planned }, 'winter'))
  expect(stuck).toMatchObject({ schedules: [], problems: ['B and Y overlap in every combination your locks and busy times allow.'] })
  expect(labels(stuck)).toEqual(['Remove Y'])
  // No section picked: its times are listed as unknown rather than left out.
  expect(generate(context({ sections: list }, { plan: [plan('Y'), planned[1]] }, 'winter')).schedules[0].unknown).toEqual(['Y'])
})

test('a full-year course also fits around what is planned later', () => {
  const list = [section('Y LEC1', [at(1, 9, 11)], year), section('B LEC1', [at(1, 10, 12)], { term: 'winter' })]
  const r = gen(list, [plan('Y'), plan('B', { term: 'winter', sections: ['B LEC1'] })])
  expect(r).toMatchObject({ schedules: [], problems: ['Every section of Y overlaps a course you planned in another term.'] })
})

test('every fix, once applied, makes a schedule', () => {
  const list = [section('A LEC1', [at(1, 9, 10)]), section('A LEC2', [at(2, 9, 10)], { status: 'full' }), section('B LEC1', [at(1, 9, 10)])]
  const ctx = context({ sections: list }, { plan: [plan('A'), plan('B')], prefs: { ...prefs, avoidFull: true } })
  const { fixes } = generate(ctx)
  expect(fixes.map((f) => f.label)).toEqual(['Include full sections', 'Remove A', 'Remove B'])
  for (const f of fixes) expect(generate({ ...ctx, profile: f.apply(ctx.profile) }).schedules, f.label).not.toEqual([])
})

test('each preference is reported in plain words when it cannot be met', () => {
  const list = [section('A LEC1', [at(5, 8, 9)], { instructor: 'x', place: 'hart' }), section('A LEC2', [at(5, 8, 9)], { instructor: 'y', status: 'cancelled' }),
    section('B LEC1', [at(5, 9, 10)], { place: 'sable' }), section('C LEC1', [at(5, 15, 19)]), section('D LEC1', [at(4, 9, 10)], { instructor: 'x' }), section('D LEC2', [at(4, 9, 10)], { instructor: 'y', status: 'full' })]
  const p = { ...prefs, daysOff: [5 as Day], notBefore: 540, notAfter: 1080, maxGap: 120, instructors: ['y'], avoidFull: true }
  const r = generate(context({ sections: list, instructors: people }, { plan: want('A', 'B', 'C', 'D'), prefs: p }))
  expect(r.schedules).toHaveLength(1)
  expect(r.schedules[0]).toMatchObject({ tight: 1, misses: ['Has Friday classes', 'Starts before 9 AM', 'Ends after 6 PM', 'Has a break longer than 2 hours', 'Has a rushed walk between classes', 'D LEC1 is not with Prof Y'] })
})

test('the best instructor fit has the highest rating, and no reviews means no rating', () => {
  const list = [section('A LEC1', [at(1, 9, 10)], { instructor: 'x' }), section('A LEC2', [at(2, 9, 10)], { instructor: 'y' }), section('A LEC3', [at(3, 12, 13)], { instructor: 'z' }), section('B LEC1', [at(1, 11, 12)])]
  const rate = (reviews: Review[], mine: Review[] = []) => generate(context({ sections: list, instructors: people, reviews }, { plan: want('A', 'B'), reviews: mine })).schedules
  const rated = rate([review('x', 3), review('y', 5), review('y', 4)])
  const best = rated.find((s) => /best instructor fit/i.test(s.name))!
  expect(best).toMatchObject({ rating: 4.5 })
  expect(best.sections.map((s) => s.id)).toContain('A LEC2')
  const none = rate([], [review('y', 5, { source: 'mine' })])
  expect(none.every((s) => s.rating === null && !/instructor/i.test(s.name))).toBe(true)
})

test('the bounds stay correct with every preference on: agrees with brute force', () => {
  const rand = random(3)
  const int = (n: number) => Math.floor(rand() * n)
  const places = ['hart', 'reed', 'sable', undefined]
  const reviews = [review('x', 4), review('y', 2)]
  let fitted = 0
  for (let run = 0; run < 200; run++) {
    const list = ['A', 'B', 'C', 'D'].flatMap((c) => Array.from({ length: 1 + int(4) }, (_, i) => {
      const [day, start] = [(1 + int(2)) as Day, 540 + 10 * int(50)]
      return section(`${c} LEC${i}`, [{ day, start, end: start + 50 + 10 * int(6) }], { place: places[int(4)], instructor: ['x', 'y', undefined][int(3)] })
    }))
    const ctx = context({ sections: list, reviews, instructors: people }, { plan: want('A', 'B', 'C', 'D'), prefs: { ...prefs, daysOff: [2], notAfter: 960, maxGap: 60, instructors: ['x'] } })
    const valid = ['A', 'B', 'C', 'D'].reduce<Section[][]>((all, c) => all.flatMap((set) => list.filter((s) => s.course === c && set.every((x) => !clash(x, s, terms))).map((s) => [...set, s])), [[]])
    const r = generate(ctx)
    expect([r.complete, r.schedules.length > 0]).toEqual([true, valid.length > 0])
    if (!valid.length) continue
    fitted++
    const walks = (v: Section[]) => v.reduce((t, s, i) => t + check(ctx, s, v.slice(i + 1)).tight.length, 0)
    const stars = (v: Section[]) => { const ids = [...new Set(v.flatMap((s) => s.instructor ?? []))]; return ids.length ? ids.reduce((t, i) => t + (i === 'x' ? 4 : 2), 0) / ids.length : 0 }
    const rows = valid.map((v) => ({ misses: missed(ctx, v).length, tight: walks(v), gaps: measure(v).gaps, stars: stars(v) }))
    const misses = Math.min(...rows.map((x) => x.misses))
    const tight = Math.min(...rows.filter((x) => x.misses === misses).map((x) => x.tight))
    const top = rows.filter((x) => x.misses === misses && x.tight === tight)
    const named = (n: RegExp) => r.schedules.find((s) => n.test(s.name))!
    for (const s of r.schedules) expect([s.misses.length, s.tight], `run ${run}`).toEqual([misses, tight])
    expect(named(/smallest gaps/i).metrics.gaps, `run ${run}`).toBe(Math.min(...top.map((x) => x.gaps)))
    expect(named(/best instructor fit/i).rating ?? 0, `run ${run}`).toBe(Math.max(...top.map((x) => x.stars)))
  }
  expect(fitted).toBeGreaterThan(100)
})

test('an unannounced time never beats a known one', () => {
  expect(ids(gen([section('A LEC1', 'tba'), section('A LEC2', [at(5, 8, 9)])], undefined, [], { daysOff: [5], notBefore: 600 }))).toEqual([['A LEC2']])
})

test('sets: complete, linked and free of overlap with themselves', () => {
  const list = [section('A LEC1', [at(1, 9, 10)], { links: ['TUT1'] }), section('A TUT1', [at(1, 9, 10)]), section('A TUT2', [at(2, 9, 10)]), section('A LEC2', [at(3, 9, 10)])]
  const all = (l: Section[]) => [...sets(uni({ sections: l }), 'A', 'fall', () => true)].map((x) => x.map((s) => s.code).join())
  expect(all(list)).toEqual(['LEC2,TUT1', 'LEC2,TUT2'])
  expect(all([])).toEqual([])
})

test('swaps keep other courses in place and say what gets better', () => {
  const list = [section('A LEC1', [at(5, 9, 10)], { status: 'full' }), section('A LEC2', [at(1, 9, 10)]), section('A LEC3', [at(2, 9, 10)]), section('A LEC4', 'tba'), section('B LEC1', [at(1, 9, 10)])]
  const ctx = context({ sections: list }, { plan: [plan('A', { sections: ['A LEC1'] }), plan('B', { sections: ['B LEC1'] })] })
  expect(swaps(ctx, 'A').map((x) => [x.sections[0].code, x.why])).toEqual([['LEC3', 'Has open seats'], ['LEC4', 'Time not announced yet, so it may still overlap']])
  expect(swaps(ctx, 'B')).toEqual([])
  expect(swaps(ctx, 'Z')).toEqual([])
  const open = context({ sections: list.map((s) => ({ ...s, status: 'open' as const })) }, ctx.profile)
  expect(swaps(open, 'A')[0].why).toBe('Frees up Friday')
})
