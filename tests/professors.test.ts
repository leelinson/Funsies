import { expect, test } from 'vitest'
import { universities } from '../src/data'
import type { Context } from '../src/domain/context'
import { NO_FILTERS } from '../src/domain/discover'
import type { Profile } from '../src/domain/types'
import { choose, consider } from '../src/domain/edit'
import { choices, findProfs } from '../src/ui/ProfessorsFind'
import { auditOf, blank, sampleProfile } from '../src/ui/store'

const [uoft, nyu] = universities
const ctxOf = (uni = uoft, more: Partial<Profile> = {}): Context => {
  const profile = { ...sampleProfile(uni), ...more }
  return { uni, profile, term: uni.terms[0], audit: auditOf(uni, profile) }
}
const ids = (r: ReturnType<typeof findProfs>) => r.rows.map((x) => x.who.id)
const find = (text: string, uni = uoft) => ids(findProfs(ctxOf(uni), { ...NO_FILTERS, text }, 'you'))

test('search reads names, typos, course codes and departments', () => {
  expect(find('Prof. Peter Morrow')).toEqual(['peter-morrow'])
  expect(find('gummalaru')).toEqual(['chandra-gummaluru'])
  expect(find('eco 364')).toContain('peter-morrow')
  expect(find('economics')).toContain('peter-morrow')
  expect(find('international trade theory')).toContain('peter-morrow')
  expect(find('zzzz')).toEqual([])
  expect(findProfs(ctxOf(nyu), { ...NO_FILTERS, text: 'evan korth' }, 'you').total).toBe(1)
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

test('looking at a class brings its recitation, swaps one part at a time, and plans nothing', () => {
  const at = (code: string) => nyu.sections.find((s) => s.id === `PSYCH-UA-32-s27-${code}`)!
  const ctx = ctxOf(nyu, blank(nyu))
  const first = consider(ctx, at('001'))
  expect(first).toHaveLength(2)
  expect(first).toContain(at('001').id)
  expect(consider(ctx, at('003'), first).sort()).toEqual([at('001').id, at('003').id])
  expect(ctx.profile.plan).toEqual([])
})
