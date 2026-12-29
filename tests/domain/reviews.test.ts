import { expect, test } from 'vitest'
import type { Context } from '../../src/domain/context'
import { digest, externalSources, reviewsFor, summarise } from '../../src/domain/reviews'
import type { Review } from '../../src/domain/types'
import { uni } from './fixtures'

let n = 0
const review = (more: Partial<Review> = {}): Review =>
  ({ id: `r${n++}`, instructor: 'x', course: 'A', term: 'Fall 2025', overall: 4, difficulty: 3, again: true, tags: [], date: '2026-01-01', source: 'demo', ...more })
const many = (count: number, more: Partial<Review> = {}) => Array.from({ length: count }, () => review(more))

test('reviews are filtered, joined with the student\'s own and sorted newest first', () => {
  const [a, b, mine, other] = [review({ date: '2025-01-01' }), review({ date: '2026-02-01', course: 'B' }), review({ date: '2026-03-01', source: 'mine' }), review({ instructor: 'y', term: 'Fall 2024' })]
  const ctx = { uni: uni({ reviews: [a, b, other] }), profile: { reviews: [mine] } } as unknown as Context
  expect(reviewsFor(ctx, { instructor: 'x' })).toEqual([mine, b, a])
  expect(reviewsFor(ctx, { instructor: 'x', course: 'A' })).toEqual([mine, a])
  expect(reviewsFor(ctx, { term: 'Fall 2024' })).toEqual([other])
  expect(ctx.uni.reviews).toEqual([a, b, other])
})

test('no reviews means no average, not a zero', () => {
  expect(summarise([])).toBeNull()
  expect(summarise([review({ source: 'mine', overall: 1 })])).toBeNull()
})

test('own reviews are counted apart and change no average', () => {
  const s = summarise([review({ overall: 5, difficulty: 5, tags: ['Engaging'] }), review({ overall: 4, difficulty: 2, again: false }), review({ source: 'mine', overall: 1, difficulty: 1, again: false, hours: 40, tags: ['Engaging'] })])!
  expect(s).toMatchObject({ count: 2, own: 1, overall: 4.5, difficulty: 3.5, again: 0.5, hours: null, few: true, spread: [0, 0, 0, 1, 1], tags: [{ tag: 'Engaging', count: 1 }] })
})

test('missing scores stay null and are left out of averages', () => {
  const s = summarise([review({ clarity: 5 }), review(), review({ clarity: 2, hours: 6 })])!
  expect(s).toMatchObject({ clarity: 3.5, hours: 6, organization: null, fairness: null })
})

test('the range follows the calendar, not the alphabet', () => {
  const range = (...terms: string[]) => summarise(terms.map((term) => review({ term })))!.range
  expect(range('Fall 2025', 'Winter 2025', 'Fall 2024')).toBe('Fall 2024 to Fall 2025')
  expect(range('Fall 2025', 'Winter 2025')).toBe('Winter 2025 to Fall 2025')
  expect(range('Fall 2025', 'Fall 2025')).toBe('Fall 2025')
})

test('themes carry their counts, and nothing is said about a few reviews', () => {
  const clear = many(7, { tags: ['Clear lectures', 'Clear lectures'], fairness: 5 })
  const reviews = [...clear, ...many(3, { fairness: 1 }), review({ tags: ['Group work'], fairness: 3 })]
  expect(digest(summarise(reviews)!)).toEqual(['7 of 11 mention clear lectures', 'Opinions on grading are split: 7 rate it high and 3 rate it low'])
  expect(digest(summarise(clear.slice(0, 4))!)).toEqual([])
  expect([4, 5].map((k) => summarise(many(k))!.few)).toEqual([true, false])
})

test('hard is never called bad teaching, and agreement is not a split', () => {
  expect(digest(summarise(many(6, { difficulty: 5, overall: 5 }))!)).toEqual([])
})

test('Rate My Professors is a link and nothing more', () => {
  const link = (id: 'uoft' | 'nyu', name?: string, reviews: Review[] = []) => externalSources({ ...uni({ reviews }), id }, name)[0]
  expect(link('uoft')).toMatchObject({ id: 'rmp', url: 'https://www.ratemyprofessors.com/', licensed: false, note: expect.stringContaining('not copy') })
  // A real person opens in their own school's search, without initials the search can't match.
  expect(link('uoft', 'A. B. Example').url).toBe('https://www.ratemyprofessors.com/search/professors/1484?q=Example')
  expect(link('nyu', "Zoë O'Example & Co").url).toBe("https://www.ratemyprofessors.com/search/professors/675?q=Zo%C3%AB%20O'Example%20%26%20Co")
  // An invented person is never searched for, because the result would be a stranger.
  expect(link('nyu', 'Invented Person', [review()]).url).toBe('https://www.ratemyprofessors.com/')
})
