import { describe, expect, it } from 'vitest'
import { universities } from '../src/data'
import type { Context } from '../src/domain/context'
import { NO_FILTERS, decode, discover, facts } from '../src/domain/discover'
import { planCourse } from '../src/domain/edit'
import type { Profile } from '../src/domain/types'
import { chips, counted, grouped, merge, similar, strengths, understand } from '../src/ui/exploreFacts'
import { auditOf, sampleProfile } from '../src/ui/store'

const ctxOf = (id: string, edit: (p: Profile) => Profile = (p) => p): Context => {
  const uni = universities.find((u) => u.id === id)!
  const profile = edit(sampleProfile(uni))
  return { uni, profile, term: uni.terms[0], audit: auditOf(uni, profile) }
}

describe.each(universities.map((u) => u.id))('%s explore', (id) => {
  const ctx = ctxOf(id)
  const all = discover(ctx, NO_FILTERS).results

  it('adds a sentence to the filters already set', () => {
    const base = { ...NO_FILTERS, fits: true, maxHours: 9 }
    expect(merge(base, { ...NO_FILTERS, maxHours: 5 })).toEqual({ ...NO_FILTERS, fits: true, maxHours: 5 })
    const { f, read } = understand(ctx, base, 'no friday classes')
    expect(read).toBe(true)
    expect(decode(f)).toEqual({ ...base, daysOff: ctx.uni.noSections ? [] : [5] })
    expect(understand(ctx, NO_FILTERS, 'zzzz with no friday classes').lost).toBe('"zzzz"')
  })

  it('gives every filter a chip that removes it', () => {
    let f = { ...NO_FILTERS, dept: ['Economics', 'Statistics'], level: [200], credits: [1], daysOff: [1, 5] as (1 | 5)[], notBefore: 600, notAfter: 1020, minRating: 4, maxDifficulty: 3,
      maxHours: 7, noPrereq: true, eligible: true, fits: true, open: true, offered: true, counts: true, req: ctx.audit!.lines[0].key, instructor: 'someone', group: ['x'] }
    const ids = chips(ctx, f).map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const chipId of ids) f = { ...f, ...chips(ctx, f).find((c) => c.id === chipId)!.off } as typeof f
    expect(f).toEqual(NO_FILTERS)
    expect(chips(ctx, { ...NO_FILTERS, daysOff: [1, 3, 5] }).map((c) => c.label)).toEqual(['Only Tuesday and Thursday'])
  })

  it('groups every result once, useful ones first', () => {
    const groups = grouped(ctx, all)
    expect(groups.flatMap((g) => g.items.map((x) => x.course.code)).sort()).toEqual(all.map((x) => x.course.code).sort())
    expect(groups[0].id).toBe('helps')
    expect(groups[0].items.every((x) => x.helping.length && x.fit.status !== 'blocked')).toBe(true)
  })

  it('says a course counts once it is planned', () => {
    const x = grouped(ctx, all)[0].items[0]
    const after = ctxOf(id, planCourse(x.course.code, ctx.term.id))
    expect(counted(ctx, x.course.code)).toEqual([])
    expect(counted(after, x.course.code).map((l) => l.key)).toContain(x.helping[0].key)
  })

  it('claims an advantage only when it is not shared', () => {
    const [a, b] = [grouped(ctx, all)[0].items[0], all.find((x) => x.fit.status === 'blocked' && !x.helping.length)!]
    expect(strengths([a, b]).get(a.course.code)).toContain('Only one that counts toward something you need')
    expect([...strengths([a, a]).values()].flat()).toEqual([])
    expect([...strengths([a]).values()].flat()).toEqual([])
  })

  it('suggests comparisons that share a requirement, and never the same course', () => {
    const x = grouped(ctx, all)[0].items[0]
    const list = similar(ctx, [x.course.code], all)
    expect(list.map((y) => y.course.code)).not.toContain(x.course.code)
    expect(list[0].helping.some((l) => x.helping.includes(l))).toBe(true)
    expect(facts(ctx, list[0].course).fit.status).not.toBe('taken')
  })
})
