import { expect, test } from 'vitest'
import { eligibility, evaluate, gradeAtLeast, type Record_ } from '../../src/domain/rules'
import type { Rule } from '../../src/domain/types'
import { LETTERS, course, uni } from './fixtures'

const u = uni({ courses: [course('A'), course('B', { exclusions: ['C'] }), course('C'), course('D', { permission: 'Ask first.' })] })
const rec = (more: Partial<Record_> = {}): Record_ => ({ attempts: [], complete: true, plan: [], ...more })
const truth = (rule: Rule, r: Record_, term = 'winter') => evaluate(u, rule, r, term).truth
const done = (code: string, grade?: string) => ({ code, grade, status: 'done' as const })
const now = (code: string) => ({ code, status: 'now' as const })

test('grades compare by number or by letter order, and unknown stays unknown', () => {
  expect(gradeAtLeast(u, '9', '50')).toBe(false)
  expect(gradeAtLeast(u, '100', '50')).toBe(true)
  expect(gradeAtLeast(u, '', '50')).toBeUndefined()
  expect(gradeAtLeast(u, 'B', '50')).toBeUndefined()
  const letters = uni({ letters: LETTERS, pass: 'D' })
  expect(gradeAtLeast(letters, ' b+ ', 'B')).toBe(true)
  expect(gradeAtLeast(letters, 'C-', 'C')).toBe(false)
  expect(gradeAtLeast(letters, 'P', 'C')).toBeUndefined()
})

test('one course: every outcome', () => {
  const min = { course: 'A', min: '70' }
  expect(truth(min, rec({ attempts: [done('A', '70')] }))).toBe('met')
  expect(truth(min, rec({ attempts: [done('A', '69')] }))).toBe('unmet')
  expect(truth(min, rec({ attempts: [done('A')] }))).toBe('unknown')
  expect(truth({ course: 'A' }, rec({ attempts: [done('A')] }))).toBe('met')
  expect(truth({ course: 'A' }, rec({ attempts: [done('A', '49')] }))).toBe('unmet')
  expect(truth({ course: 'A' }, rec({ attempts: [now('A')] }))).toBe('conditional')
  expect(truth({ course: 'A' }, rec())).toBe('unmet')
  expect(truth({ course: 'A' }, rec({ complete: false }))).toBe('unknown')
  expect(truth({ course: 'NOT-LISTED' }, rec({ attempts: [done('NOT-LISTED', '80')] }))).toBe('met')
  expect(truth(min, rec({ attempts: [done('A', '40'), done('A', '75')] }))).toBe('met')
  expect(truth(min, rec({ attempts: [done('A', '60'), now('A')] }))).toBe('conditional')
})

test('a planned prerequisite only helps from an earlier term', () => {
  const plan = [{ code: 'A', term: 'fall', sections: [] }]
  expect(truth({ course: 'A' }, rec({ plan }))).toBe('conditional')
  expect(truth({ course: 'A' }, rec({ plan }), 'fall')).toBe('unmet')
})

test('nested rules', () => {
  const r = rec({ attempts: [done('A', '80'), now('B')] })
  const [met, cond, unmet, unknown]: Rule[] = [{ course: 'A' }, { course: 'B' }, { course: 'C' }, { manual: 'Ask the department' }]
  expect(truth({ all: [met, { any: [unmet, cond] }] }, r)).toBe('conditional')
  expect(truth({ all: [met, cond, unknown] }, r)).toBe('unknown')
  expect(truth({ all: [unknown, unmet] }, r)).toBe('unmet')
  expect(truth({ any: [unknown, unmet] }, r)).toBe('unknown')
  expect(truth({ any: [unknown, met] }, r)).toBe('met')
  expect(truth({ n: 2, of: [met, unmet, cond] }, r)).toBe('conditional')
  expect(truth({ n: 2, of: [met, unmet, unmet] }, r)).toBe('unmet')
  expect(truth({ n: 3, of: [met, met] }, r)).toBe('unmet')
  expect(truth({ all: [] }, r)).toBe('met')
  expect(truth({ any: [] }, r)).toBe('unmet')
  expect(evaluate(u, { all: [met, { any: [unmet, cond] }] }, r, 'fall').parts?.[1].parts).toHaveLength(2)
})

test('a corequisite can be in the same term, and is only a question until it is planned', () => {
  const r = { course: 'A', together: true } as const
  const plan = (term: string) => rec({ plan: [{ code: 'A', term, sections: [] }] })
  expect(truth(r, rec())).toBe('unknown')
  expect(truth(r, plan('fall'), 'fall')).toBe('conditional')
  expect(truth({ course: 'A' }, plan('fall'), 'fall')).toBe('unmet')
})

test('an exclusion blocks the course that names it, both in one term, and never after a failed attempt', () => {
  const [, b, c] = u.courses
  expect(eligibility(u, b, rec({ attempts: [done('C', '60')] }), 'fall').status).toBe('blocked')
  const reverse = eligibility(u, c, rec({ plan: [{ code: 'B', term: 'fall', sections: [] }] }), 'fall')
  expect(reverse.status).toBe('blocked')
  expect(reverse.notes).toEqual(["You can't get credit for this and B."])
  // B names C, so C can follow B. CSC148H1 after CSC108H1 works this way.
  expect(eligibility(u, c, rec({ attempts: [now('B')] }), 'fall').status).toBe('eligible')
  expect(eligibility(u, c, rec({ attempts: [done('B', '30')] }), 'fall').status).toBe('eligible')
})

test('taken, failed and permission', () => {
  const [a, , , d] = u.courses
  expect(eligibility(u, a, rec({ attempts: [done('A', '20'), done('A', '55')] }), 'fall').label).toBe('Completed')
  expect(eligibility(u, a, rec({ attempts: [now('A')] }), 'fall').label).toBe('In progress')
  expect(eligibility(u, a, rec({ attempts: [done('A', '20')] }), 'fall').status).toBe('eligible')
  expect(eligibility(u, d, rec(), 'fall')).toMatchObject({ status: 'conditional', notes: ['Ask first.'] })
  expect(eligibility(u, { ...d, prereq: { course: 'A' } }, rec(), 'fall')).toMatchObject({ status: 'blocked', notes: ['Ask first.'] })
})

test('reserved for other schools: conditional, unless something worse applies', () => {
  const c = course('R', { reserved: { schools: ['stern'], text: 'Business students first.' } })
  const label = (more: Partial<Record_>, x = c) => eligibility(u, x, rec(more), 'fall')
  expect(label({ degree: 'arts' })).toMatchObject({ status: 'conditional', label: 'Restricted for your school', notes: ['Business students first.'] })
  expect(label({ degree: 'stern' })).toMatchObject({ status: 'eligible', notes: [] })
  // No degree picked: the note shows, but nothing is claimed about this student.
  for (const degree of [null, undefined]) expect(label({ degree })).toMatchObject({ status: 'eligible', notes: ['Business students first.'] })
  expect(label({ degree: 'arts' }, { ...c, prereq: { course: 'A' } })).toMatchObject({ status: 'blocked', label: 'Prerequisite missing', notes: ['Business students first.'] })
  expect(label({ degree: 'arts' }, { ...c, permission: 'Ask first.' }).notes).toEqual(['Business students first.', 'Ask first.'])
  expect(label({ degree: 'arts', attempts: [done('R', '80')] }).status).toBe('taken')
})

test('a first-year seminar closes once a student is past first year', () => {
  const u = uni({ courses: [course('SEM', { firstYear: true }), course('A', { credits: 4 })], secondYearAt: 4 })
  expect(eligibility(u, u.courses[0], rec(), 'fall').status).toBe('eligible')
  expect(eligibility(u, u.courses[0], rec({ attempts: [now('A')] }), 'fall').status).toBe('eligible')
  expect(eligibility(u, u.courses[0], rec({ attempts: [done('A', '70')] }), 'fall')).toMatchObject({ status: 'blocked', label: 'First-year students only' })
})
