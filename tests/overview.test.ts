import { describe, expect, it } from 'vitest'
import { universities } from '../src/data'
import type { Context } from '../src/domain/context'
import { planCourse } from '../src/domain/edit'
import { project } from '../src/domain/roadmap'
import { check, clashes, components } from '../src/domain/timetable'
import type { Profile, University } from '../src/domain/types'
import { issuesOf, needs, pathOf } from '../src/ui/OverviewFacts'
import { auditOf, sampleProfile } from '../src/ui/store'

const context = (uni: University, more: Partial<Profile> = {}): Context => {
  const profile = { ...sampleProfile(uni), ...more }
  return { uni, profile, term: uni.terms[0], audit: auditOf(uni, profile) }
}
/** Two single lectures of different courses that overlap in the first term. */
function pair(uni: University) {
  const ctx = context(uni)
  const own = uni.sections.filter((s) => s.term === uni.terms[0].id && s.status === 'open' && Array.isArray(s.meetings))
  const all = own.flatMap((a) => own.filter((b) => a.course < b.course && clashes(check(ctx, a, [b]))).map((b) => [a, b] as const))
  return all.find(([a, b]) => [a, b].every((s) => components(uni, s.course, s.term).length === 1)) ?? all[0]
}

describe.each(universities)('$id', (uni) => {
  it('splits every remaining credit over the terms up to the estimated finish', () => {
    const ctx = context(uni)
    const p = project(ctx)!
    const steps = pathOf(ctx, p)
    expect(steps.reduce((t, s) => t + s.open, 0)).toBeCloseTo(p.remaining)
    expect(steps.at(-1)!.term?.id).toBe(p.term!.id)
    expect(steps.every((s) => s.planned + s.open <= ctx.profile.pace)).toBe(true)
  })
  it('puts credits beyond the listed terms last', () => {
    const ctx = context(uni, { attempts: [], pace: Number(uni.creditStep) })
    expect(pathOf(ctx, project(ctx)!).at(-1)!.term).toBeNull()
  })
  it('lists unfinished requirements without the grand total', () => {
    const { audit } = context(uni)
    const list = needs(audit!)
    expect(list.every((l) => l.status === 'outstanding')).toBe(true)
    expect(list.some((l) => l.req.label === 'Total credits')).toBe(false)
  })
  it.skipIf(uni.noSections)('reports an overlap once, and its fix clears it', () => {
    const [a, b] = pair(uni)
    const plan = [a, b].map((s) => ({ code: s.course, term: s.term, sections: [s.id] }))
    const ctx = context(uni, { plan })
    const found = issuesOf(ctx).filter((i) => i.id.startsWith('clash:'))
    expect(found).toHaveLength(1)
    expect(found[0].text).toContain('overlaps')
    const { fix } = found[0]
    if (!('edit' in fix)) return expect(fix.to.view).toBe('timetable')
    expect(issuesOf(context(uni, fix.edit(ctx.profile))).some((i) => i.id === found[0].id)).toBe(false)
  })
  it('leaves a clean plan alone', () => {
    const ctx = context(uni)
    expect(issuesOf(ctx).filter((i) => !i.id.startsWith('mix'))).toEqual([])
  })
  it.skipIf(uni.noSections)('asks for sections when a course has none', () => {
    const term = uni.terms[0].id
    const code = uni.sample.saved.find((c) => components(uni, c, term).length)!
    const ctx = context(uni)
    expect(issuesOf(context(uni, planCourse(code, term)(ctx.profile))).map((i) => i.id)).toContain(`times:${code}`)
  })
})
