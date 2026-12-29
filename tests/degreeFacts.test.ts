import { expect, test } from 'vitest'
import { universities } from '../src/data'
import type { Context } from '../src/domain/context'
import { planIssues } from '../src/domain/roadmap'
import type { Planned, Profile, UniversityId } from '../src/domain/types'
import { inTerm, missingFirst, problems, problemWith, shared, uses, whatIf, yearOf, years } from '../src/ui/DegreeFacts'
import { auditOf, sampleProfile } from '../src/ui/store'

const put = (code: string, term: string): Planned => ({ code, term, sections: [] })
const ctx = (id: UniversityId, more: Partial<Profile> = {}): Context => {
  const uni = universities.find((u) => u.id === id)!
  const profile = { ...sampleProfile(uni), ...more }
  return { uni, profile, term: uni.terms[0], audit: auditOf(uni, profile) }
}

test('years run from fall to summer, with January before spring and unreadable terms kept apart', () => {
  const { uni } = ctx('nyu')
  const out = years(uni, [{ code: 'A', status: 'done', term: 'January 2026' }, { code: 'B', status: 'done', term: 'fall 2025' }, { code: 'C', status: 'done' }, { code: 'D', status: 'done', term: 'Transfer' }, { code: 'E', status: 'now', term: 'Spring 2027' }])
  expect(out.undated.map((a) => a.code)).toEqual(['C', 'D'])
  expect(out.years[0]).toMatchObject({ from: 2025, columns: [[{ attempts: [{ code: 'B' }] }], [{ name: 'January 2026' }], []] })
  expect(out.years[1].columns[1][0]).toMatchObject({ term: { id: 's27' }, attempts: [{ code: 'E' }] })
  expect(out.years[2].columns[1].map((c) => c.season)).toEqual(['january', 'spring'])
  expect(uni.terms.map(yearOf).slice(0, 3)).toEqual([2026, 2026, 2027])
})

test('a full-year course shows in both terms with half its credits in each', () => {
  const { uni } = ctx('uoft')
  const plan = [put('ECO202Y1', 'f27')]
  expect(inTerm(uni, plan, 'f27')).toMatchObject({ credits: 0.5, courses: [{ continues: false }] })
  expect(inTerm(uni, plan, 'w28')).toMatchObject({ credits: 0.5, courses: [{ continues: true }] })
  expect(inTerm(uni, plan, 's28').courses).toEqual([])
})

test('problems join issues of one course, and a missing prerequisite can be added first', () => {
  const c = ctx('uoft', { plan: [put('CSC309H1', 'f27'), put('PSY372H1', 'f28')] })
  expect(problems(c)).toMatchObject([{ code: 'CSC309H1', tone: 'warn', issues: [{ kind: 'prereq' }, { kind: 'season' }] }, { code: 'PSY372H1', issues: [{ kind: 'prereq' }] }])
  const issue = planIssues(c).find((i) => i.code === 'PSY372H1')!
  expect(missingFirst(c, issue)).toMatchObject({ code: 'PSY260H1', term: { id: 'w27' } })
  // CSC209H1 has prerequisites of its own, so adding it would only move the problem.
  expect(missingFirst(c, planIssues(c)[0])).toBeUndefined()
})

test('a move is judged only by the problems it adds', () => {
  const c = ctx('uoft', { plan: [put('PSY260H1', 'w27'), put('PSY372H1', 'f27')] })
  expect(problemWith(c, 'PSY260H1', 'f27')).toContain('finished first')
  expect(problemWith(c, 'PSY372H1', 'f28')).toBeUndefined()
})

test('uses leaves out credit totals, and shared lists courses in two programs', () => {
  const a = ctx('uoft', { programs: ['uoft-economics', 'uoft-statistics-minor'] }).audit!
  expect(uses(a).get('ECO220Y1')!.map((l) => l.group)).toEqual(['Honours BA or BSc', 'Economics major', 'Statistics minor'])
  expect(shared(a).find((x) => x.code === 'ECO220Y1')!.programs).toEqual(['Economics major', 'Statistics minor'])
})

test('what if: joins when accepted, otherwise gives up a minor before a major', () => {
  const nyu = whatIf(ctx('nyu'))
  expect(nyu.find((o) => o.program.id === 'nyu-computer-science')).toMatchObject({ instead: [], fits: true })
  expect(nyu.find((o) => o.program.id === 'nyu-psychology')).toMatchObject({ instead: ['Psychology minor'], fits: true })
  expect(nyu.some((o) => o.program.id === 'nyu-economics-minor')).toBe(false)
  expect(whatIf(ctx('uoft')).find((o) => o.program.id === 'uoft-economics-specialist')!.instead).toContain('Economics major')
  expect(whatIf(ctx('uoft', { degree: null }))).toEqual([])
})
