import { describe, expect, test } from 'vitest'
import { universities } from '../src/data'
import { courseOf, eligibility, UNREAD } from '../src/domain/rules'
import type { Attempt } from '../src/domain/types'

const uni = (id: string) => universities.find((u) => u.id === id)!
const status = (id: string, code: string, grades: Record<string, string | undefined>, more: { degree?: string; complete?: boolean } = {}) =>
  eligibility(uni(id), courseOf(uni(id), code)!, { attempts: Object.entries(grades).map(([code, grade]): Attempt => ({ code, status: 'done', ...(grade && { grade }) })), complete: true, plan: [], ...more }, uni(id).terms[0].id)

describe('official prerequisites, end to end', () => {
  test('ECON-UA 11 needs economics and mathematics, both at C', () => {
    const at = (g: Record<string, string | undefined>, more = {}) => status('nyu', 'ECON-UA 11', g, more).status
    // The bulletin also accepts an AP score, which Pathway can't check, so without economics the answer is unknown, never yes.
    expect(at({})).toBe('blocked')
    expect(at({ 'ECON-UA 2': 'B' })).toBe('blocked')
    expect(at({ 'MATH-UA 132': 'B' })).toBe('unknown')
    expect(at({ 'ECON-UA 2': 'C', 'MATH-UA 132': 'C' })).toBe('eligible')
    expect(at({ 'ECON-UA 2': 'C', 'MATH-UA 132': 'C-' })).toBe('blocked')
    expect(at({ 'ECON-UA 2': 'C-', 'MATH-UA 132': 'C' })).toBe('unknown')
    expect(at({ 'ECON-UA 2': 'B', 'MATH-UA 132': undefined })).toBe('unknown')
    expect(status('nyu', 'ECON-UA 11', { 'ECON-UA 2': 'C', 'MATH-UA 132': 'C' }).label).toBe('Prerequisites met')
  })

  test('a course you finished or are taking still shows what it needs', () => {
    expect(status('nyu', 'ECON-UA 11', { 'ECON-UA 11': 'B' })).toMatchObject({ status: 'taken', label: 'Completed', check: { parts: [{ text: 'One of these' }, { text: 'One of these' }] } })
  })

  test('ECON-UA 12 needs both groups, and ECON-UA 368 keeps its Stern limit apart from them', () => {
    expect(status('nyu', 'ECON-UA 12', { 'ECON-UA 11': 'B' }).status).toBe('blocked')
    expect(status('nyu', 'ECON-UA 12', { 'ECON-UA 11': 'B', 'ECON-UA 1': 'B' }).status).toBe('eligible')
    const finance = status('nyu', 'ECON-UA 368', { 'ECON-UA 10': 'B', 'ECON-UA 12': 'B', 'ECON-UA 266': 'B' })
    expect(finance).toMatchObject({ status: 'conditional', check: { truth: 'met' } })
    expect(finance.notes.join()).toContain('Stern School of Business')
    expect(courseOf(uni('nyu'), 'ECON-UA 368')!.exclusions).toEqual(['FINC-UB 2'])
  })

  test('ECO200Y1 keeps each pathway, its own marks and its exclusions', () => {
    const at = (g: Record<string, string>) => status('uoft', 'ECO200Y1', g).status
    expect(at({ ECO101H1: '63', ECO102H1: '63', MAT133Y1: '50' })).toBe('eligible')
    expect(at({ ECO101H1: '62', ECO102H1: '63', MAT133Y1: '50' })).toBe('blocked')
    expect(at({ ECO105Y1: '80', MAT135H1: '60', MAT136H1: '60' })).toBe('eligible')
    expect(at({ ECO105Y1: '79', MAT135H1: '60', MAT136H1: '60' })).toBe('blocked')
    expect(at({ MGEA02H3: '67', MGEA06H3: '67', MAT137Y1: '60' })).toBe('eligible')
    expect(at({ ECO101H1: '80', ECO102H1: '80' })).toBe('blocked')
    expect(at({ ECO101H1: '80', ECO102H1: '80', MAT133Y1: '70', ECO206Y1: '70' })).toBe('blocked')
  })
})

test.each(universities)('$name never says a course is open to you when nobody knows', (u) => {
  const nobody = { attempts: [], complete: true, plan: [] }
  for (const c of u.courses) {
    expect(!!c.prereq && !!c.noPrereq, c.code).toBe(false)
    if (!c.prereq && !c.noPrereq && !c.graduate) expect(eligibility(u, c, nobody, u.terms[0].id), c.code).toMatchObject({ status: expect.stringMatching(/unknown|conditional/), label: expect.not.stringContaining('No prerequisites') })
  }
})

test('a course no official page describes is not verified', () => {
  const lost = uni('nyu').courses.find((c) => !c.prereq && !c.noPrereq && !c.graduate && !uni('nyu').degrees.find((d) => d.id === c.school)?.listed)!
  expect(eligibility(uni('nyu'), lost, { attempts: [], complete: true, plan: [] }, 's27').label).toBe(UNREAD)
})

describe('Purdue, from its Schedule of Classes', () => {
  const at = (code: string, grades: Record<string, string>) => status('purdue', code, grades)
  test('CS 25000 needs CS 18200 and CS 24000, both at C', () => {
    expect(at('CS 25000', { 'CS 24000': 'B' }).status).toBe('blocked')
    expect(at('CS 25000', { 'CS 18200': 'B' }).status).toBe('blocked')
    expect(at('CS 25000', { 'CS 18200': 'B', 'CS 24000': 'C-' }).status).toBe('blocked')
    expect(at('CS 25000', { 'CS 18200': 'C', 'CS 24000': 'C' }).check!.truth).toBe('met')
  })
  test('who may register is kept apart from prerequisites', () => {
    const ready = at('CS 25200', { 'CS 25000': 'C', 'CS 25100': 'C' })
    expect(ready).toMatchObject({ status: 'conditional', label: 'Check who can register', check: { truth: 'met' } })
    expect(at('CS 25200', { 'CS 25000': 'C' }).status).toBe('blocked')
  })
  test('MA 16600 takes C- in a first calculus course, or both halves of a split one', () => {
    expect(at('MA 16600', { 'MA 16500': 'C-' }).status).toBe('eligible')
    expect(at('MA 16600', { 'MA 16500': 'D+' }).status).toBe('blocked')
    expect(at('MA 16600', { 'MA 22300': 'B' }).status).toBe('blocked')
    expect(at('MA 16600', { 'MA 22300': 'B', 'MA 22400': 'B' }).status).toBe('eligible')
  })
  test('PHYS 17200 leaves test scores for the student to check', () => {
    expect(at('PHYS 17200', { 'MA 16500': 'D' }).check!.truth).toBe('met')
    expect(at('PHYS 17200', {}).status).not.toBe('eligible')
  })
  test('sections that go together stay together', () => {
    const list = uni('purdue').sections.filter((s) => s.course === 'CS 25200')
    const [first, second] = ['LE1', 'LE2'].map((c) => list.find((s) => s.code === c)!)
    expect(first.links!.some((l) => second.links!.includes(l))).toBe(false)
    expect(list.every((s) => /^\d{5}$/.test(s.officialId))).toBe(true)
  })
})
