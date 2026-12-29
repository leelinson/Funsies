import { expect, test } from 'vitest'
import { universities } from '../src/data'
import type { Context } from '../src/domain/context'
import { NO_FILTERS } from '../src/domain/discover'
import type { Profile } from '../src/domain/types'
import { choose } from '../src/domain/edit'
import { choices, findProfs } from '../src/ui/ProfessorsFind'
import { auditOf, blank, sampleProfile } from '../src/ui/store'

const [uoft, nyu] = universities
const ctxOf = (uni = uoft, more: Partial<Profile> = {}): Context => {
  const profile = { ...sampleProfile(uni), ...more }
  return { uni, profile, term: uni.terms[0], audit: auditOf(uni, profile) }
}
const ids = (r: ReturnType<typeof findProfs>) => r.rows.map((x) => x.who.id)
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

test('what a filter hides is counted', () => {
  const r = findProfs(ctxOf(), { ...NO_FILTERS, offered: true }, 'name')
  const away = uoft.instructors.filter((i) => !uoft.sections.some((s) => s.instructor === i.id && s.term === uoft.terms[0].id && s.status !== 'cancelled'))
  expect(ids(r)).not.toContain(away[0].id)
  expect(r.hidden).toEqual([{ why: `not teaching in ${uoft.terms[0].name}`, count: away.length, off: { offered: false } }])
  expect(r.total + away.length).toBe(uoft.instructors.length)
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
