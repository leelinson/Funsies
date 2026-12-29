import { expect, test } from 'vitest'
import { parseHistory } from '../../src/domain/history'
import { LETTERS, course, uni } from './fixtures'

const num = uni({ courses: ['CSC108H1', 'MAT137Y1', 'ABC1', 'ABC18', 'XYZ200H1', 'XYZ200Y1'].map((c) => course(c)) })
const let_ = uni({ id: 'nyu', letters: LETTERS, pass: 'D', courses: ['ECON-UA 1', 'ECON-UA 10', 'MATH-UA 121'].map((c) => course(c)) })
const one = (u: typeof num, line: string) => { const [{ line: _, ...rest }] = parseHistory(u, line); return rest }
const ok = (code: string, grade: string) => ({ code, status: 'done', grade, issue: undefined })

test('number grades in any layout', () => {
  for (const l of ['CSC108H1 85', 'csc108h1,85', 'CSC 108 H1\t85%', '  CSC-108-H1 : 85 ', '- CSC108H1 85', 'CSC108 85', 'CSC108H1  Intro to Programming  0.50  85  A-'])
    expect(one(num, l), l).toEqual(ok('CSC108H1', '85'))
  expect(one(num, 'CSC108H1 100').grade).toBe('100')
})
test('letter grades in any layout', () => {
  for (const l of ['MATH-UA 121 B-', 'math ua 121, b-', 'MATH-UA\t121\tB\u2212', 'MATH-UA 121 Calculus I 4.0 B-', 'MATHUA121 B-'])
    expect(one(let_, l), l).toEqual(ok('MATH-UA 121', 'B-'))
})
test('codes that begin other codes', () => {
  expect(one(let_, 'ECON-UA 1 A')).toEqual(ok('ECON-UA 1', 'A'))
  expect(one(let_, 'ECON-UA 10 A')).toEqual(ok('ECON-UA 10', 'A'))
  expect(one(num, 'ABC1 8')).toEqual(ok('ABC1', '8'))
  expect(one(num, 'ABC1 85')).toEqual(ok('ABC1', '85'))
  expect(one(num, 'ABC18 85')).toEqual(ok('ABC18', '85'))
  // Two catalogue codes continue this one, so it is not guessed.
  expect(one(num, 'XYZ200 70')).toEqual({ code: 'XYZ200', status: 'done', grade: '70', issue: 'Not among the courses Pathway has' })
})
test('a digit in the code is never a grade', () => {
  expect(one(num, 'CSC108H1')).toEqual({ code: 'CSC108H1', status: 'done', grade: undefined, issue: 'No grade found' })
  expect(one(num, 'PHY 999')).toMatchObject({ code: 'PHY 999', grade: undefined })
})
test('unlisted codes keep their grade', () => {
  expect(one(num, 'PHY999H1 78')).toEqual({ code: 'PHY999H1', status: 'done', grade: '78', issue: 'Not among the courses Pathway has' })
  expect(one(let_, 'phys-ua  11, A-')).toMatchObject({ code: 'PHYS-UA 11', grade: 'A-' })
})
test('in progress', () => {
  for (const l of ['CSC108H1 in progress', 'CSC108H1, In-Progress', 'CSC108H1 IP', 'CSC108H1 IPR', 'CSC108H1 (current)'])
    expect(one(num, l), l).toEqual({ code: 'CSC108H1', status: 'now', issue: undefined })
  expect(one(num, 'CSC108H1 Current Topics 85')).toEqual(ok('CSC108H1', '85'))
})
test('bad and doubtful grades are flagged, not guessed', () => {
  expect(one(num, 'CSC108H1 850')).toMatchObject({ grade: undefined, issue: '850 is not a grade we recognise' })
  expect(one(num, 'CSC108H1 85.5')).toMatchObject({ grade: undefined, issue: 'No grade found' })
  expect(one(let_, 'MATH-UA 121 A+')).toMatchObject({ grade: undefined, issue: 'A+ is not a grade we recognise' })
  expect(one(num, 'MAT137Y1 Calculus 1 72')).toMatchObject({ grade: '72', issue: 'Check the grade' })
})
test('blank lines and Windows line ends', () => {
  expect(parseHistory(num, 'CSC108H1 85\r\n\r\n  \nMAT137Y1 70').map((p) => p.line)).toEqual(['CSC108H1 85', 'MAT137Y1 70'])
  expect(parseHistory(num, '')).toEqual([])
})
