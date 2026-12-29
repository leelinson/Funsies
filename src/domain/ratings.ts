import type { University, UniversityId } from './types'

/** School ids in Rate My Professors' own search address. Purdue's could not be confirmed, so its link searches every school. */
const SCHOOL: Partial<Record<UniversityId, number>> = { uoft: 1484, nyu: 675 }
/** Opens someone's name in Rate My Professors' search. Pathway holds no ratings, so this is a link and nothing more. */
export function ratingsUrl(uni: University, name: string) {
  // Schools often publish initials, which their search does not match.
  const words = name.split(/\s+/).filter((w) => !/^\p{L}\.?$/u.test(w)).join(' ')
  return `https://www.ratemyprofessors.com/search/professors${SCHOOL[uni.id] ? `/${SCHOOL[uni.id]}` : ''}?q=${encodeURIComponent(words)}`
}
