import { expect, test } from 'vitest'
import { universities } from '../src/data'
import { planCourse } from '../src/domain/edit'
import { around, generate } from '../src/domain/timetable'
import type { Profile, Section } from '../src/domain/types'
import { agenda, conflicts, continuing, differences, missingParts, options, tradeoff, type Option } from '../src/ui/TimetableFacts'
import { auditOf, sampleProfile } from '../src/ui/store'

const [uoft] = universities
const ctxOf = (uni: typeof uoft, more: Partial<Profile> = {}) => {
  const profile = { ...sampleProfile(uni), ...more }
  return { uni, profile, term: uni.terms.find((t) => t.id === profile.term)!, audit: auditOf(uni, profile) }
}
const id = (uni: typeof uoft, course: string, code: string) => uni.sections.find((s) => s.course === course && s.term === uni.terms[0].id && s.code === code)!.id
const get = (uni: typeof uoft, x: string) => uni.sections.find((s) => s.id === x)!

test('a course is missing parts until each component is picked', () => {
  const lec = id(uoft, 'CSC258H1', 'LEC0101')
  expect(missingParts(uoft, { code: 'CSC258H1', term: 'w27', sections: [lec] })).toEqual(['PRA'])
  expect(missingParts(uoft, { code: 'CSC258H1', term: 'w27', sections: [lec, id(uoft, 'CSC258H1', 'PRA5101')] })).toEqual([])
})

test('a section fits around the parts of its course that stay, not those it replaces', () => {
  const [lec, tut] = [id(uoft, 'CSC111H1', 'LEC0101'), id(uoft, 'CSC111H1', 'TUT0101')]
  const ctx = ctxOf(uoft, { plan: [{ code: 'CSC111H1', term: 'w27', sections: [lec, tut] }] })
  expect(around(ctx, get(uoft, id(uoft, 'CSC111H1', 'TUT0102'))).map((s) => s.id)).toEqual([lec])
  const linked = ctxOf(uoft, { plan: [{ code: 'CSC258H1', term: 'w27', sections: [id(uoft, 'CSC258H1', 'LEC0101'), id(uoft, 'CSC258H1', 'PRA5101')] }] })
  expect(around(linked, get(uoft, id(uoft, 'CSC258H1', 'LEC0201')))).toEqual([])
})

test('lists each overlap once, with classes and commitments', () => {
  const [a, b] = [get(uoft, id(uoft, 'CSC258H1', 'LEC0101')), get(uoft, id(uoft, 'LAT101H1', 'LEC0101'))]
  const block = { id: 'x', label: 'Work', days: [3 as const], start: 660, end: 720 }
  expect(conflicts(uoft, [a, b], [])).toEqual([{ a, b }])
  expect(conflicts(uoft, [a], [block])).toEqual([{ a, block }])
})

test('full-year courses in progress are flagged until their time is blocked', () => {
  expect(continuing(ctxOf(uoft)).map((a) => a.code)).toEqual(['ECO200Y1', 'ECO220Y1'])
  expect(continuing(ctxOf(uoft, { blocks: [{ id: 'x', label: 'ECO200Y1', days: [1], start: 600, end: 700 }] })).map((a) => a.code)).toEqual(['ECO220Y1'])
  expect(continuing(ctxOf(uoft, { term: 'f27' }))).toEqual([])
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

test('using an option gives exactly its sections', () => {
  for (const uni of [uoft]) {
    const pair = ['CSC111H1', 'ECO364H1']
    const ctx = ctxOf(uni, { plan: pair.map((code) => ({ code, term: uni.terms[0].id, sections: [] })) })
    const list = options(ctx, generate(ctx).schedules)
    expect(list.length).toBeGreaterThan(1)
    const best = list[1]
    expect(best.use!(ctx.profile).plan.flatMap((p) => p.sections).sort()).toEqual(best.sections.map((s) => s.id).sort())
    expect(differences(best.sections, best.sections)).toEqual([])
    expect(differences([], best.sections).map((d) => d.code).sort()).toEqual(pair)
  }
})

test('generating a heavy term stays quick enough to run while preferences change', () => {
  const codes = ['MAT136H1', 'MAT223H1', 'STA238H1', 'ECO102H1', 'CSC148H1', 'BIO130H1']
  const profile = codes.reduce((p, c) => planCourse(c, 'w27')(p), sampleProfile(uoft))
  const t = performance.now()
  generate(ctxOf(uoft, profile))
  const ms = performance.now() - t
  expect(ms).toBeLessThan(1500)
})
