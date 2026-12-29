import { expect, test } from 'vitest'
import { nearly, search } from '../../src/domain/search'
import { course, section, uni } from './fixtures'

const u = uni({
  courses: [
    course('CSC108H1', { title: 'Introduction to Computer Programming', dept: 'Computer Science', topics: ['object-oriented design'] }),
    course('CSC148H1', { title: 'Introduction to Computer Science', dept: 'Computer Science', topics: ['recursion'] }),
    course('CSCI-UA 101', { title: 'Data Structures', dept: 'Computer Science', about: 'Programming with lists.' }),
    course('MAT137Y1', { title: 'Calculus with Proofs', dept: 'Mathematics' }),
    course('CHM135H1', { title: 'Physical Principles', dept: 'Chemistry' }),
    course('MUS110H1', { title: 'Music History', dept: 'Music', about: 'Science of sound.' }),
  ],
  instructors: [{ id: 'g', name: 'Zoé García', title: '', dept: '', taught: {} }, { id: 'o', name: "Pat O'Brien", title: '', dept: '', taught: {} }, { id: 'c', name: 'Lee Chen', title: '', dept: '', taught: {} }],
  sections: [
    section('CSC148H1 LEC1', 'tba', { instructor: 'g' }), section('MUS110H1 LEC1', 'tba', { instructor: 'c' }),
    section('MAT137Y1 LEC1', 'tba', { instructor: 'o' }), section('CSC108H1 LEC1', 'tba', { instructor: 'g', term: 'winter' }),
  ],
})
const find = (q: string) => search(u, q, 'fall').map((c) => c.code)

test('codes: exact first, any spacing or punctuation, partial', () => {
  for (const q of ['CSC108H1', 'csc 108 h1', ' csc-108-H1 ', 'csc108', '108']) expect(find(q)[0], q).toBe('CSC108H1')
  for (const q of ['csci-ua 101', 'CSCIUA101', 'csci ua.101', 'ua 101', 'csci\u2011ua\t101']) expect(find(q)[0], q).toBe('CSCI-UA 101')
  expect(find('csc')).toEqual(['CSC108H1', 'CSC148H1', 'CSCI-UA 101'])
  expect(find('ua')).toEqual(['CSCI-UA 101'])
  expect(find('csc 999')).toEqual([])
})
test('letters in the middle of a code never outrank a title', () => expect(find('sci')[0]).toBe('CSC148H1'))
test('words, punctuation inside words and filler', () => {
  expect(find('object oriented')).toEqual(['CSC108H1'])
  expect(find('object-oriented')).toEqual(['CSC108H1'])
  expect(find('the science of programming')).toEqual(['CSC108H1', 'CSCI-UA 101'])
  expect(find('programming')[0]).toBe('CSC108H1')
})
test('typos, only when nothing matches as typed', () => {
  for (const q of ['calclus', 'claculus', 'calculuss', 'calkulus']) expect(find(q), q).toEqual(['MAT137Y1'])
  expect(find('chem')).toEqual(['CHM135H1'])
  expect(find('csc109')).toEqual([])
  expect([nearly('abc', 'abcd'), nearly('ab', 'ba'), nearly('abcd', 'badc'), nearly('abc', 'abcde')]).toEqual([true, true, false, false])
})
test('instructors for this term, with or without accents', () => {
  for (const q of ['garcia', 'García', 'zoe garcia', 'csc 148 garcia', 'csc148 garcia']) expect(find(q), q).toEqual(['CSC148H1'])
  for (const q of ["o'brien", 'obrien', 'O\u2019Brien']) expect(find(q), q).toEqual(['MAT137Y1'])
})
test('synonyms', () => {
  expect(find('coding')[0]).toBe('CSC108H1')
  expect(find('math')).toEqual(['MAT137Y1'])
})
test('empty shows all, symbols alone match nothing', () => {
  expect(find('  ')).toHaveLength(6)
  expect(find('???')).toEqual([])
})
