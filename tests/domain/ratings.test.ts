import { expect, test } from 'vitest'
import { ratingsUrl } from '../../src/domain/ratings'
import { uni } from './fixtures'

test('a professor opens in their own school\'s search, without initials it can\'t match', () => {
  expect(ratingsUrl({ ...uni(), id: 'uoft' }, 'A. B. Example')).toBe('https://www.ratemyprofessors.com/search/professors/1484?q=Example')
  expect(ratingsUrl({ ...uni(), id: 'nyu' }, "Zoë O'Example & Co")).toBe("https://www.ratemyprofessors.com/search/professors/675?q=Zo%C3%AB%20O'Example%20%26%20Co")
})
