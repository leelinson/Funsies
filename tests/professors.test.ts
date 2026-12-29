import { expect, test } from 'vitest'
import { universities } from '../src/data'
import type { Context } from '../src/domain/context'
import { NO_FILTERS } from '../src/domain/discover'
import type { Profile, Review } from '../src/domain/types'
import { choose, deleteReview, saveReview } from '../src/domain/edit'
import { choices, contrasts, findProfs, steady } from '../src/ui/ProfessorsFind'
import { auditOf, blank, sampleProfile } from '../src/ui/store'

const [uoft, nyu] = universities
const ctxOf = (uni = uoft, more: Partial<Profile> = {}): Context => {
  const profile = { ...sampleProfile(uni), ...more }
  return { uni, profile, term: uni.terms[0], audit: auditOf(uni, profile) }
}
const ids = (r: ReturnType<typeof findProfs>) => r.groups.flatMap((g) => g.rows.map((x) => x.who.id))
const find = (text: string, uni = uoft) => ids(findProfs(ctxOf(uni), { ...NO_FILTERS, text }, 'you'))

test('search reads names, typos, course codes, departments and subjects', () => {
  expect(find('Prof. Vargason')).toEqual(['varga'])
  expect(find('vargasin')).toEqual(['varga'])
  expect(find('mathematics').sort()).toEqual(['osei', 'wrenn'])
  expect(find('mtx 223').sort()).toEqual(['osei', 'wrenn'])
  // An exact code is not a prefix search: 1 is not 10, 11 or 12.
  expect(find('econ-ux 1', nyu)).toEqual(expect.arrayContaining(['halvo', 'bramm']))
  expect(find('econ-ux 1', nyu)).not.toContain('zelen')
  expect(find('macroeconomics')).toContain('birch')
  expect(find('zzzz')).toEqual([])
})

test('people with few or no reviews are never ranked among the rest', () => {
  for (const uni of universities) for (const sort of ['rating', 'easier', 'lighter'] as const) {
    const { groups, total } = findProfs(ctxOf(uni), NO_FILTERS, sort)
    expect(total).toBe(uni.instructors.length)
    expect(groups[0].title).toBeUndefined()
    expect(groups[0].rows.every((r) => r.summary && !r.summary.few)).toBe(true)
    expect(groups.slice(1).every((g) => g.title?.startsWith('Not ranked'))).toBe(true)
  }
  expect(steady(4.6, 5, 4)).toBeLessThan(steady(4.5, 12, 4))
})

test('missing reviews fail a rating filter, and what a filter hides is counted', () => {
  const r = findProfs(ctxOf(), { ...NO_FILTERS, minRating: 4 }, 'name')
  expect(ids(r)).not.toContain('nadir')
  expect(r.hidden.find((h) => h.why === 'without reviews')).toMatchObject({ count: uoft.instructors.filter((i) => !uoft.reviews.some((x) => x.instructor === i.id)).length, off: { minRating: null } })
  expect(r.total + r.hidden.reduce((t, h) => t + h.count, 0)).toBe(uoft.instructors.length)
})

test('choices start with planned courses and leave out completed ones', () => {
  const list = choices(ctxOf(uoft, { plan: [{ code: 'STX255H1', term: 'w27', sections: [] }] }))
  expect(list[0]).toMatchObject({ code: 'STX255H1', why: 'In your plan' })
  expect(list.every((c) => c.ids.length > 1 && !uoft.sample.attempts.some((a) => a.code === c.code))).toBe(true)
})

test('choosing a lecture brings a tutorial that goes with it, and swapping keeps one course', () => {
  const at = (code: string) => uoft.sections.find((s) => s.id === `STX220H1-w27-${code}`)!
  const start = ctxOf(uoft, blank(uoft))
  const first = choose(start, at('LEC0101')).edit(start.profile)
  expect(first.plan).toHaveLength(1)
  expect(first.plan[0].sections).toHaveLength(2)
  expect(at('LEC0101').links).toContain(uoft.sections.find((s) => s.id === first.plan[0].sections.find((x) => x.includes('TUT')))!.code)
  const next = choose(ctxOf(uoft, first), at('LEC0201'))
  const second = next.edit(first)
  expect(second.plan).toHaveLength(1)
  expect(second.plan[0].sections).toContain(at('LEC0201').id)
  expect(second.plan[0].sections).not.toContain(at('LEC0101').id)
  expect(second.plan[0].sections).toHaveLength(2)
})

test('contrasts need a real gap and enough reviews on both sides', () => {
  const s = (overall: number, few = false) => ({ overall, few, difficulty: 3, clarity: null, organization: null, fairness: null, hours: null }) as never
  expect(contrasts([{ name: 'A', summary: s(3) }, { name: 'B', summary: s(4.5) }])).toMatchObject([{ topic: 'Teaching', text: 'B 4.5, A 3.0' }])
  expect(contrasts([{ name: 'A', summary: s(4.2) }, { name: 'B', summary: s(4.5) }])).toEqual([])
  expect(contrasts([{ name: 'A', summary: s(2, true) }, { name: 'B', summary: s(4.5) }])).toEqual([])
})

test('one review per person, course and term', () => {
  const r = (more: Partial<Review>): Review => ({ id: 'a', instructor: 'varga', course: 'ECX101H1', term: 'Fall 2025', overall: 4, difficulty: 3, again: true, tags: [], date: '2026-12-29', source: 'mine', ...more })
  let p = saveReview(r({}))(blank(uoft))
  p = saveReview(r({ id: 'b', overall: 2 }))(p)
  expect(p.reviews).toEqual([r({ id: 'b', overall: 2 })])
  // Editing moves the review to another term instead of leaving a copy behind.
  p = saveReview(r({ id: 'b', term: 'Winter 2026' }))(p)
  expect(p.reviews).toEqual([r({ id: 'b', term: 'Winter 2026' })])
  expect(deleteReview('b')(p).reviews).toEqual([])
})
