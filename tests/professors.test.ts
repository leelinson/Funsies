import { expect, test } from 'vitest'
import { universities } from '../src/data'
import type { Context } from '../src/domain/context'
import { NO_FILTERS } from '../src/domain/discover'
import type { Profile, Review } from '../src/domain/types'
import { choose, deleteReview, saveReview } from '../src/domain/edit'
import { choices, contrasts, findProfs } from '../src/ui/ProfessorsFind'
import { auditOf, blank, sampleProfile } from '../src/ui/store'

const [uoft, nyu] = universities
const ctxOf = (uni = uoft, more: Partial<Profile> = {}): Context => {
  const profile = { ...sampleProfile(uni), ...more }
  return { uni, profile, term: uni.terms[0], audit: auditOf(uni, profile) }
}
const ids = (r: ReturnType<typeof findProfs>) => r.groups.flatMap((g) => g.rows.map((x) => x.who.id))
const find = (text: string, uni = uoft) => ids(findProfs(ctxOf(uni), { ...NO_FILTERS, text }, 'you'))

test('search reads names, typos, course codes and departments', () => {
  expect(find('Prof. Peter Morrow')).toEqual(['peter-morrow'])
  expect(find('gummalaru')).toEqual(['chandra-gummaluru'])
  expect(find('eco 364')).toContain('peter-morrow')
  expect(find('economics')).toContain('peter-morrow')
  expect(find('international trade theory')).toContain('peter-morrow')
  expect(find('zzzz')).toEqual([])
  expect(findProfs(ctxOf(nyu), NO_FILTERS, 'you').total).toBe(0)
})

test('someone who teaches with others is found by the course too', () => {
  const s = uoft.sections.find((x) => x.also)!
  expect(find(s.course)).toEqual(expect.arrayContaining([s.instructor, ...s.also!]))
})

test('choices start with planned courses and leave out completed ones', () => {
  const list = choices(ctxOf(uoft, { plan: [{ code: 'ECO333H1', term: 'w27', sections: [] }] }))
  expect(list[0]).toMatchObject({ code: 'ECO333H1', why: 'In your plan' })
  expect(list.every((c) => c.ids.length > 1 && !uoft.sample.attempts.some((a) => a.code === c.code))).toBe(true)
})

test('choosing a lecture brings a practical that goes with it, and swapping keeps one course', () => {
  const at = (code: string) => uoft.sections.find((s) => s.id === `CSC258H1-w27-${code}`)!
  const start = ctxOf(uoft, blank(uoft))
  const first = choose(start, at('LEC0101')).edit(start.profile)
  expect(first.plan.map((p) => [...p.sections].sort())).toEqual([[at('LEC0101').id, at('PRA5101').id]])
  const second = choose(ctxOf(uoft, first), at('LEC0201')).edit(first)
  expect(second.plan.map((p) => [...p.sections].sort())).toEqual([[at('LEC0201').id, at('PRA5201').id]])
})

test('contrasts need a real gap and enough reviews on both sides', () => {
  const s = (overall: number, few = false) => ({ overall, few, difficulty: 3, clarity: null, organization: null, fairness: null, hours: null }) as never
  expect(contrasts([{ name: 'A', summary: s(3) }, { name: 'B', summary: s(4.5) }])).toMatchObject([{ topic: 'Teaching', text: 'B 4.5, A 3.0' }])
  expect(contrasts([{ name: 'A', summary: s(4.2) }, { name: 'B', summary: s(4.5) }])).toEqual([])
  expect(contrasts([{ name: 'A', summary: s(2, true) }, { name: 'B', summary: s(4.5) }])).toEqual([])
})

test('one review per person, course and term', () => {
  const r = (more: Partial<Review>): Review => ({ id: 'a', instructor: 'peter-morrow', course: 'ECO364H1', term: 'Fall 2025', overall: 4, difficulty: 3, again: true, tags: [], date: '2026-12-29', source: 'mine', ...more })
  let p = saveReview(r({}))(blank(uoft))
  p = saveReview(r({ id: 'b', overall: 2 }))(p)
  expect(p.reviews).toEqual([r({ id: 'b', overall: 2 })])
  // Editing moves the review to another term instead of leaving a copy behind.
  p = saveReview(r({ id: 'b', term: 'Winter 2026' }))(p)
  expect(p.reviews).toEqual([r({ id: 'b', term: 'Winter 2026' })])
  expect(deleteReview('b')(p).reviews).toEqual([])
})
