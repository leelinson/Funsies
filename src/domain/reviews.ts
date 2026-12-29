import type { Context } from './context'
import type { Review, University } from './types'

/** Demo reviews plus the student's own, newest first. `term` is a term name, as on the review. */
export const reviewsFor = ({ uni, profile }: Context, f: { instructor?: string; course?: string; term?: string }): Review[] =>
  [...uni.reviews, ...profile.reviews]
    .filter((r) => (!f.instructor || r.instructor === f.instructor) && (!f.course || r.course === f.course) && (!f.term || r.term === f.term))
    .sort((a, b) => b.date.localeCompare(a.date))

export type Summary = {
  /** Demo reviews behind every number here. */
  count: number
  overall: number
  difficulty: number
  /** Share who would take it again, 0 to 1. */
  again: number
  clarity: number | null
  organization: number | null
  fairness: number | null
  hours: number | null
  tags: { tag: string; count: number }[]
  /** Terms covered, such as 'Fall 2024 to Winter 2026'. */
  range: string
  /** Under five reviews: too few to describe a pattern. */
  few: boolean
  /** How many gave each overall score, 1 to 5. */
  spread: number[]
  /** The student's own unpublished reviews, left out of every number above. */
  own: number
  /** Topics where at least a quarter score 4 or more and a quarter score 2 or less. */
  split: { topic: string; high: number; low: number }[]
}

const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null)
const SEASONS = ['january', 'winter', 'spring', 'summer', 'fall']
const order = (term: string) => {
  const [season, year] = term.toLowerCase().split(' ')
  return Number(year) * 10 + SEASONS.indexOf(season)
}

export function summarise(reviews: Review[]): Summary | null {
  const demo = reviews.filter((r) => r.source === 'demo')
  if (!demo.length) return null
  const scores = (key: 'overall' | 'clarity' | 'organization' | 'fairness' | 'hours') => demo.flatMap((r) => r[key] ?? [])
  const terms = [...new Set(demo.map((r) => r.term))].sort((a, b) => order(a) - order(b))
  const tags = Map.groupBy(demo.flatMap((r) => [...new Set(r.tags)]), (t) => t)
  return {
    count: demo.length,
    overall: mean(scores('overall'))!,
    difficulty: mean(demo.map((r) => r.difficulty))!,
    again: demo.filter((r) => r.again).length / demo.length,
    clarity: mean(scores('clarity')), organization: mean(scores('organization')), fairness: mean(scores('fairness')), hours: mean(scores('hours')),
    tags: [...tags].map(([tag, list]) => ({ tag, count: list.length })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag)),
    range: terms.length > 1 ? `${terms[0]} to ${terms.at(-1)}` : terms[0],
    few: demo.length < 5,
    spread: [1, 2, 3, 4, 5].map((n) => demo.filter((r) => Math.round(r.overall) === n).length),
    own: reviews.length - demo.length,
    split: ([['teaching', 'overall'], ['clarity', 'clarity'], ['organization', 'organization'], ['grading', 'fairness']] as const).flatMap(([topic, key]) => {
      const list = scores(key)
      const [high, low] = [list.filter((n) => n >= 4).length, list.filter((n) => n <= 2).length]
      return list.length >= 5 && Math.min(high, low) >= list.length / 4 ? [{ topic, high, low }] : []
    }),
  }
}

/** Recurring themes and disagreements, each with the count behind it. */
export function digest(s: Summary): string[] {
  if (s.few) return []
  return [
    ...s.tags.filter((t) => t.count >= 3 && t.count >= s.count / 3).slice(0, 3).map((t) => `${t.count} of ${s.count} mention ${t.tag.toLowerCase()}`),
    ...s.split.map((x) => `Opinions on ${x.topic} are split: ${x.high} rate it high and ${x.low} rate it low`),
  ]
}

type Source = { id: 'rmp'; name: string; url: string; licensed: boolean; note: string }
/** Outside review sites. Unlicensed means link only: an authorized provider is added here. */
const SOURCES: Source[] = [
  {
    id: 'rmp', name: 'Rate My Professors', url: 'https://www.ratemyprofessors.com/', licensed: false,
    note: 'Opens their site. Pathway links out and does not copy their ratings. A licensed feed can be plugged in later.',
  },
]
export const externalSources = (_uni: University): Source[] => SOURCES
