import { expect, test } from 'vitest'
import { excerpt, nyuBody, nyuRule, slug, text, uoftRule } from '../scripts/import-parse.mjs'

test('UofT prerequisites: slashes are choices, commas and semicolons are all needed, grades stay with their course', () => {
  expect(uoftRule('ECO101H1(63%), ECO102H1(63%); MAT133Y1/ (MAT135H1, MAT136H1)')).toEqual({ all: [
    { course: 'ECO101H1', min: '63' }, { course: 'ECO102H1', min: '63' },
    { any: [{ course: 'MAT133Y1' }, { all: [{ course: 'MAT135H1' }, { course: 'MAT136H1' }] }] },
  ] })
  expect(uoftRule('60% or higher in CSC148H1/ 60% or higher in CSC111H1')).toEqual({ any: [{ course: 'CSC148H1', min: '60' }, { course: 'CSC111H1', min: '60' }] })
  expect(uoftRule('PSY100H1/ (PSYA01H3 and PSYA02H3), and STA220H1 or ECO220Y1')).toEqual({ all: [
    { any: [{ course: 'PSY100H1' }, { all: [{ course: 'PSYA01H3' }, { course: 'PSYA02H3' }] }] }, { any: [{ course: 'STA220H1' }, { course: 'ECO220Y1' }] },
  ] })
  // A misplaced bracket in the calendar would otherwise ask for two calculus sequences at once.
  expect(uoftRule('(MAT148H1, MAT149H1/ MAT137Y1)')).toEqual({ any: [{ all: [{ course: 'MAT148H1' }, { course: 'MAT149H1' }] }, { course: 'MAT137Y1' }] })
  expect(uoftRule('')).toBeUndefined()
})

test('wording that is not fully understood is kept as written', () => {
  expect(uoftRule('CSC148H1; permission of the instructor')).toEqual({ all: [{ course: 'CSC148H1' }, { manual: 'permission of the instructor' }] })
  expect(uoftRule('CSC148H1, or a similar course')).toEqual({ manual: 'CSC148H1, or a similar course' })
  expect(uoftRule('Knowledge of Latin/Greek')).toEqual({ manual: 'Knowledge of Latin/Greek' })
})

test('UofT corequisites, shared minimum grades and choices in words', () => {
  expect(uoftRule('PSY100H1', 'STA220H1')).toEqual({ all: [{ course: 'PSY100H1' }, { course: 'STA220H1', together: true }] })
  expect(uoftRule('', 'STA220H1 and approval')).toEqual({ manual: 'Taken before or at the same time: STA220H1 and approval' })
  expect(uoftRule('60% or higher in (CSC148H1/ CSC111H1)')).toEqual({ any: [{ course: 'CSC148H1', min: '60' }, { course: 'CSC111H1', min: '60' }] })
  expect(uoftRule('CSC108H1/ (equivalent programming experience)')).toEqual({ any: [{ course: 'CSC108H1' }, { manual: 'equivalent programming experience' }] })
})

test('NYU prerequisites: exams stay as words, and mixed joins without brackets are not guessed', () => {
  expect(nyuRule('Min grade C for all reqs: (ECON-UA 2 OR AP Exam Microeconomics >= 4) AND MATH-UA 121')).toEqual({ all: [
    { any: [{ course: 'ECON-UA 2', min: 'C' }, { manual: 'AP Exam Microeconomics >= 4' }] }, { course: 'MATH-UA 121', min: 'C' },
  ] })
  expect(nyuRule('ECON-UA 1 AND ECON-UA 2 OR ECON-UB 1')).toEqual({ manual: 'ECON-UA 1 AND ECON-UA 2 OR ECON-UB 1' })
  expect(nyuRule('MATH-UA 262 with a Minimum Grade of C or MATH-UA 268')).toEqual({ any: [{ course: 'MATH-UA 262', min: 'C' }, { course: 'MATH-UA 268' }] })
  expect(nyuRule('')).toBeUndefined()
})

test('text, ids and openings', () => {
  expect(text('<p>Labour &amp; pay\u2014today</p>')).toBe('Labour & pay, today')
  expect(slug('José Núñez-Ruiz')).toBe('jose-nunez-ruiz')
  expect(excerpt(`${'A sentence that is long enough to keep on its own here. '.repeat(3)}${'word '.repeat(60)}`)).toEqual([expect.stringMatching(/here\.$/), true])
  expect(excerpt('Short.')).toEqual(['Short.', false])
})

test('NYU descriptions lose the old teachers and terms in front, never a prerequisite', () => {
  expect(nyuBody('Gollwitzer, West. Offered every semester. 4 points. Introduction to theories.')).toBe('Introduction to theories.')
  expect(nyuBody('Prerequisite: by application. Offered every year. 4 points. Trains students.')).toMatch(/^Prerequisite/)
  expect(nyuBody('Reed. Offered every year. 4 points.')).toBe('Reed. Offered every year. 4 points.')
})
