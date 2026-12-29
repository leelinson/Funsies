import type { Context } from '../domain/context'
import { applySections, applyVariation } from '../domain/edit'
import { reviewsFor, summarise } from '../domain/reviews'
import { check, clash, clock, components, hitsBlock, linked, measure, missed, running, siblings, walkMinutes, type Metrics, type Schedule } from '../domain/timetable'
import type { Block, Day, Meeting, Planned, Profile, Section, University } from '../domain/types'

export const minutes = (min: number) => {
  const [h, m] = [Math.floor(min / 60), min % 60]
  return [h && `${h} hr`, m && `${m} min`].filter(Boolean).join(' ') || 'None'
}
export const both = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0] ?? '')
export const nice = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-CA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
export const codes = (list: Section[]) => both(list.map((s) => s.code))
export const same = (a: Section[], b: Section[]) => a.length === b.length && a.every((s) => b.includes(s))
const timed = (s: Section): Meeting[] => (Array.isArray(s.meetings) ? s.meetings : [])

/** Parts, such as a tutorial, that a planned course still has no section for. */
export const missingParts = (uni: University, p: Planned) =>
  components(uni, p.code, p.term).filter((c) => !siblings(uni, p.code, p.term).some((s) => s.comp === c && p.sections.includes(s.id)))

/** What a section has to fit around if it is chosen, including the parts of its own course that would stay. */
export function around({ uni, profile, term }: Context, s: Section): Section[] {
  const own = siblings(uni, s.course, s.term)
  const kept = running(uni, profile, term.id).filter((x) => x.course === s.course && x.comp !== s.comp && linked(x, s, own))
  return [...running(uni, profile, term.id, s.course), ...kept]
}

export type Conflict = { a: Section; b?: Section; block?: Block }
/** Every overlap once. */
export const conflicts = (uni: University, sections: Section[], blocks: Block[]): Conflict[] => [
  ...sections.flatMap((a, i) => sections.slice(i + 1).filter((b) => clash(a, b, uni.terms)).map((b) => ({ a, b }))),
  ...sections.flatMap((a) => { const block = hitsBlock(a, blocks); return block ? [{ a, block }] : [] }),
]

/**
 * Full-year courses in progress whose second half falls in this term. The data has no times for them,
 * so without a commitment they could overlap everything here unnoticed.
 */
export const continuing = ({ uni, profile, term }: Context) =>
  uni.id !== 'uoft' || term.season !== 'winter' ? [] : profile.attempts.filter((a) =>
    a.status === 'now' && /Y\d$/.test(a.code) && a.term === `Fall ${Number(term.start.slice(0, 4)) - 1}` && !profile.blocks.some((b) => b.label.startsWith(a.code)))

export type Row = { start: number; end: number; section?: Section; block?: Block; weeks?: Meeting['weeks']; /** Break before this one. */ gap: number; walk: number | null }
/** One day in order, with the break and the walk before each class. */
export function agenda(uni: University, day: Day, sections: Section[], blocks: Block[]): Row[] {
  const rows = [
    ...sections.flatMap((section) => timed(section).filter((m) => m.day === day).map((m) => ({ start: m.start, end: m.end, weeks: m.weeks, section }))),
    ...blocks.filter((b) => b.days.includes(day)).map((block) => ({ start: block.start, end: block.end, block })),
  ].sort((a, b) => a.start - b.start) as Omit<Row, 'gap' | 'walk'>[]
  let end = rows[0]?.start ?? 0
  return rows.map((r, i) => {
    const gap = Math.max(0, r.start - end)
    end = Math.max(end, r.end)
    const before = rows[i - 1]?.section
    return { ...r, gap, walk: before && r.section ? walkMinutes(uni, before, r.section) : null }
  })
}

export type Option = Pick<Schedule, 'name' | 'sections' | 'metrics' | 'misses' | 'rating' | 'tight' | 'unknown'> & {
  id: string
  kind: 'now' | 'saved' | 'found'
  conflicts: Conflict[]
  /** Courses without a full set of sections. */
  unplaced: string[]
  use?: (p: Profile) => Profile
}
function describe(ctx: Context, sections: Section[], plan: Planned[]) {
  const { uni, profile } = ctx
  const walking = { ...ctx, profile: { ...profile, prefs: { ...profile.prefs, travel: true } } }
  const rated = [...new Set(sections.flatMap((s) => s.instructor ?? []))].flatMap((id) => summarise(reviewsFor(ctx, { instructor: id }))?.overall ?? [])
  return {
    sections, metrics: measure(sections), misses: missed(ctx, sections),
    rating: rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null,
    tight: sections.reduce((n, s, i) => n + check(walking, s, sections.slice(i + 1)).tight.length, 0),
    unknown: sections.filter((s) => s.meetings === 'tba').map((s) => `${s.course} ${s.code}`),
    conflicts: conflicts(uni, sections, profile.blocks),
    unplaced: plan.filter((p) => !components(uni, p.code, p.term).length || missingParts(uni, p).length).map((p) => p.code),
  }
}

/** The timetable in use, the saved ones for this term and the generated ones, measured the same way. */
export function options(ctx: Context, found: Schedule[]): Option[] {
  const { uni, profile, term } = ctx
  const now: Option = { ...describe(ctx, running(uni, profile, term.id), profile.plan.filter((p) => p.term === term.id)), id: 'now', kind: 'now', name: 'Your timetable now' }
  return [
    now,
    ...found.map((s, i): Option => ({
      ...s, id: `found${i}`, kind: 'found', conflicts: [], unplaced: [], use: applySections(term.id, s.sections.map((x) => x.id), uni),
    })),
    ...profile.variations.filter((v) => v.term === term.id).map((v): Option => {
      const use = applyVariation(v.id)
      return { ...describe(ctx, running(uni, use(profile), term.id), v.plan), id: v.id, kind: 'saved', name: v.name, use }
    }),
  ]
}

type Measure = { value: (o: Option) => number | null; /** Smallest difference worth mentioning. */ step: number; good: (o: Option) => string; cost: (o: Option) => string }
const time = (key: 'earliest' | 'latest') => ({ metrics }: Option) => clock((metrics as Metrics)[key]!)
// Lower is better in all of them.
const MEASURES: Measure[] = [
  { value: (o) => o.metrics.days, step: 1, good: (o) => `Only ${o.metrics.days} ${o.metrics.days === 1 ? 'day' : 'days'} with classes`, cost: (o) => `Classes on ${o.metrics.days} days` },
  { value: (o) => o.metrics.earliest && -o.metrics.earliest, step: 30, good: (o) => `Nothing before ${time('earliest')(o)}`, cost: (o) => `A ${time('earliest')(o)} start` },
  { value: (o) => o.metrics.latest, step: 30, good: (o) => `Done by ${time('latest')(o)}`, cost: (o) => `Class until ${time('latest')(o)}` },
  { value: (o) => o.metrics.gaps, step: 30, good: (o) => (o.metrics.gaps ? `Only ${minutes(o.metrics.gaps)} between classes all week` : 'No gaps between classes'), cost: (o) => `${minutes(o.metrics.gaps)} between classes over the week` },
  { value: (o) => o.rating && -Math.round(o.rating * 10), step: 1, good: (o) => `Highest demo teaching average, ${o.rating!.toFixed(1)}`, cost: (o) => `Lowest demo teaching average, ${o.rating!.toFixed(1)}` },
]
/** What picking this one gains and costs next to the others. Says nothing about a measure they all share. */
export function tradeoff(o: Option, all: Option[]): { good: string[]; cost: string[] } {
  const [good, cost]: string[][] = [[], []]
  for (const m of MEASURES) {
    const mine = m.value(o)
    const values = all.flatMap((x) => m.value(x) ?? [])
    if (mine === null || values.length < 2) continue
    const [low, high] = [Math.min(...values), Math.max(...values)]
    if (high - low < m.step) continue
    if (mine === low) good.push(m.good(o))
    else if (mine === high) cost.push(m.cost(o))
  }
  return { good, cost }
}

/** Courses whose sections differ between two timetables. */
export function differences(a: Section[], b: Section[]) {
  return [...new Set([...a, ...b].map((s) => s.course))].flatMap((code) => {
    const [from, to] = [a, b].map((list) => list.filter((s) => s.course === code))
    return same(from, to) ? [] : [{ code, from: from.filter((s) => !to.includes(s)), to: to.filter((s) => !from.includes(s)) }]
  })
}
