import { expect, test } from 'vitest'
import { universities } from '../src/data'
import { planCourse } from '../src/domain/edit'
import { around, generate } from '../src/domain/timetable'
import type { Profile, Section } from '../src/domain/types'
import { agenda, conflicts, continuing, differences, missingParts, options, tradeoff, type Option } from '../src/ui/TimetableFacts'
import { auditOf, sampleProfile } from '../src/ui/store'

const [uoft, nyu] = universities
const ctxOf = (uni: typeof uoft, more: Partial<Profile> = {}) => {
  const profile = { ...sampleProfile(uni), ...more }
  return { uni, profile, term: uni.terms.find((t) => t.id === profile.term)!, audit: auditOf(uni, profile) }
}
const id = (uni: typeof uoft, course: string, code: string) => uni.sections.find((s) => s.course === course && s.term === uni.terms[0].id && s.code === code)!.id
const get = (uni: typeof uoft, x: string) => uni.sections.find((s) => s.id === x)!

test('a course is missing parts until each component is picked', () => {
  const lec = id(uoft, 'ECX101H1', 'LEC0101')
  expect(missingParts(uoft, { code: 'ECX101H1', term: 'w27', sections: [lec] })).toEqual(['TUT'])
  expect(missingParts(uoft, { code: 'ECX101H1', term: 'w27', sections: [lec, id(uoft, 'ECX101H1', 'TUT0101')] })).toEqual([])
})

test('a section fits around the parts of its course that stay, not those it replaces', () => {
  const [lec, rct] = [id(nyu, 'ECON-UX 1', 'LEC 001'), id(nyu, 'ECON-UX 1', 'RCT 004')]
  const ctx = ctxOf(nyu, { plan: [{ code: 'ECON-UX 1', term: 's27', sections: [lec, rct] }] })
  expect(around(ctx, get(nyu, id(nyu, 'ECON-UX 1', 'RCT 005'))).map((s) => s.id)).toEqual([lec])
  expect(around(ctx, get(nyu, id(nyu, 'ECON-UX 1', 'LEC 003')))).toEqual([])
})

test('lists each overlap once, with classes and commitments', () => {
  const [a, b] = [get(uoft, id(uoft, 'ECX101H1', 'LEC0101')), get(uoft, id(uoft, 'MTX223H1', 'LEC0101'))]
  const block = { id: 'x', label: 'Work', days: [3 as const], start: 600, end: 660 }
  expect(conflicts(uoft, [a, b], [])).toEqual([{ a, b }])
  expect(conflicts(uoft, [a], [block])).toEqual([{ a, block }])
})

test('full-year courses in progress are flagged until their time is blocked', () => {
  expect(continuing(ctxOf(uoft)).map((a) => a.code)).toEqual(['ECX200Y1', 'LNX100Y1'])
  expect(continuing(ctxOf(uoft, { blocks: [{ id: 'x', label: 'ECX200Y1', days: [1], start: 600, end: 700 }] })).map((a) => a.code)).toEqual(['LNX100Y1'])
  expect(continuing(ctxOf(uoft, { term: 'f27' }))).toEqual([])
  expect(continuing(ctxOf(nyu)).map((a) => a.code).sort()).toEqual(['CORE-UX 20', 'SPAN-UX 9'])
})

test('a day lists breaks from the latest finish so far', () => {
  const at = (start: number, end: number) => ({ ...uoft.sections[0], id: `${start}`, place: undefined, meetings: [{ day: 1, start, end }] }) as Section
  expect(agenda(uoft, 1, [at(780, 840), at(540, 720), at(600, 660)], []).map((r) => r.gap)).toEqual([0, 0, 60])
})

test('trade-offs name what differs and stay silent on ties', () => {
  const option = (days: number, gaps: number) => ({ metrics: { days, gaps, earliest: 600, latest: 900 }, rating: null }) as Option
  const [a, b] = [option(3, 240), option(5, 0)]
  expect(tradeoff(a, [a, b])).toEqual({ good: ['Only 3 days with classes'], cost: ['4 hr between classes over the week'] })
  expect(tradeoff(a, [a, a])).toEqual({ good: [], cost: [] })
})

test('using an option gives exactly its sections, for both universities', () => {
  for (const uni of universities) {
    const ctx = ctxOf(uni, { plan: uni.sample.saved.slice(0, 2).map((code) => ({ code, term: uni.terms[0].id, sections: [] })) })
    const list = options(ctx, generate(ctx).schedules)
    expect(list.length).toBeGreaterThan(1)
    const best = list[1]
    expect(best.use!(ctx.profile).plan.flatMap((p) => p.sections).sort()).toEqual(best.sections.map((s) => s.id).sort())
    expect(differences(best.sections, best.sections)).toEqual([])
    expect(differences([], best.sections).map((d) => d.code).sort()).toEqual(uni.sample.saved.slice(0, 2).sort())
  }
})

test('generating a heavy term stays quick enough to run while preferences change', () => {
  const codes = ['ECX101H1', 'ECX306H1', 'ECX320H1', 'STX255H1', 'CSX148H1', 'RSX219H1']
  const profile = codes.reduce((p, c) => planCourse(c, 'w27')(p), sampleProfile(uoft))
  const t = performance.now()
  generate(ctxOf(uoft, profile))
  const ms = performance.now() - t
  expect(ms).toBeLessThan(1500)
})
