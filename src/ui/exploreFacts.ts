import { helps, specific, type Line } from '../domain/audit'
import type { Context } from '../domain/context'
import { NO_FILTERS, encode, parseIntent, type Filters, type Found } from '../domain/discover'
import { offering } from '../domain/roadmap'
import { DAY_NAMES, clock } from '../domain/timetable'
import type { Day, Section } from '../domain/types'
import { num, plural, sectionsOf } from './store'

/** Many NYU courses have numbers such as 10, which belong to no hundred. */
export const levelText = (n: number) => (n ? `${n}-level` : 'Numbered under 100')

/** What was typed wins; every other filter already set stays. */
export const merge = (base: Filters, typed: Filters): Filters => ({
  ...base, ...Object.fromEntries(Object.entries(typed).filter(([k, v]) => (Array.isArray(v) ? v.length : v !== NO_FILTERS[k as keyof Filters]))),
})

/** Reads a sentence on top of the filters in `base`. `lost` holds words that match nothing. */
export function understand(ctx: Context, base: Filters, text: string) {
  const { filters, read } = parseIntent(ctx, text)
  return { f: encode(merge(base, filters)), read: read.length > 0, lost: read.find((r) => r.startsWith('Ignored '))?.slice(8), untimed: read.some((r) => r.startsWith('No class times')) }
}

export type Chip = { id: string; label: string; off: Partial<Filters> }
/** Each active filter in words, with the change that removes it. The search text is left to the search field. */
export function chips({ uni, term, audit }: Context, f: Filters): Chip[] {
  const each = <K extends 'dept' | 'group' | 'level' | 'credits'>(key: K, say: (v: Filters[K][number]) => string): Chip[] =>
    (f[key] as Filters[K][number][]).map((v) => ({ id: `${key}${v}`, label: say(v), off: { [key]: (f[key] as unknown[]).filter((x) => x !== v) } }))
  const one = (key: keyof Filters, label: string): Chip[] => (f[key] === NO_FILTERS[key] ? [] : [{ id: key, label, off: { [key]: NO_FILTERS[key] } }])
  const only = ([1, 2, 3, 4, 5] as Day[]).filter((d) => !f.daysOff.includes(d))
  return [
    ...one('req', `Counts toward ${audit?.lines.find((l) => l.key === f.req)?.req.label ?? 'a requirement not in your plan'}`),
    ...one('counts', 'Counts toward something you need'), ...one('eligible', 'You can take it'), ...one('noPrereq', 'No prerequisites'),
    ...each('dept', String), ...each('group', String), ...each('level', levelText), ...each('credits', (v) => `${num(uni, v)} ${v === 1 ? 'credit' : 'credits'}`),
    ...one('fits', 'Fits your timetable'), ...one('open', 'Open sections'), ...one('offered', `Offered in ${term.name}`),
    ...(f.daysOff.length > 2 && only.length
      ? [{ id: 'days', label: `Only ${only.map((d) => DAY_NAMES[d]).join(' and ')}`, off: { daysOff: [] } }]
      : f.daysOff.map((d) => ({ id: `day${d}`, label: `No ${DAY_NAMES[d]} classes`, off: { daysOff: f.daysOff.filter((x) => x !== d) } }))),
    ...one('notBefore', `Nothing before ${clock(f.notBefore ?? 0)}`), ...one('notAfter', `Nothing after ${clock(f.notAfter ?? 0)}`),
    ...one('instructor', `With ${uni.instructors.find((i) => i.id === f.instructor)?.name ?? 'an unknown professor'}`),
    ...one('minRating', `Professor rated ${f.minRating} or higher`), ...one('maxDifficulty', `Difficulty ${f.maxDifficulty} or lower`), ...one('maxHours', `Up to ${f.maxHours} hours a week`),
  ]
}

/** Requirements a course could still help with. */
export const needs = (ctx: Context): Line[] => (ctx.audit?.lines ?? []).filter((l) => l.status === 'outstanding' && specific(l))
/** Only the program or degree separates two requirements that share a name. */
export const lineName = (lines: Line[], l: Line) => (lines.some((x) => x !== l && x.req.label === l.req.label) ? `${l.req.label} (${l.group})` : l.req.label)
export const progress = ({ uni }: Context, l: Line) => {
  const show = (n: number) => (l.unit === 'credits' ? num(uni, n) : String(n))
  return `${show(l.done + l.now + l.planned)} of ${show(l.need)} ${l.unit}`
}

/** Requirements this course already counts in, from the student's record or plan. */
export function counted(ctx: Context, code: string): Line[] {
  const all = (ctx.audit?.lines ?? []).filter((l) => l.req.kind !== 'manual' && l.items.some((i) => i.course.code === code))
  // Totals that any course adds to are worth naming only when there is nothing better to say.
  return all.some(specific) ? all.filter(specific) : all
}
/** The student's own sections this term, or else a set that would fit. */
export function timesOf({ uni, term }: Context, x: Found): { mine: boolean; set: Section[] } {
  const own = x.planned?.term === term.id ? sectionsOf(uni, x.planned.sections) : []
  return own.length ? { mine: true, set: own } : { mine: false, set: x.fitTimes.sets ?? [] }
}

/** Hours a week outside class, and where the number comes from. */
export function hours({ course, rating }: Found): { text: string; high: number; from: string } | null {
  if (course.syllabus) {
    const [low, high] = course.syllabus.hours
    return { text: low === high ? `${low}` : `${low} to ${high}`, high, from: `one ${course.syllabus.from} syllabus` }
  }
  return rating?.hours ? { text: `about ${Math.round(rating.hours)}`, high: rating.hours, from: plural(rating.count, 'demo review') } : null
}

export const SORTS = { useful: 'Most useful to you', rated: 'Highest rated', light: 'Lightest workload', code: 'Course code' } as const
export type Sort = keyof typeof SORTS
export function sorted(list: Found[], by: Sort): Found[] {
  if (by === 'code') return list.toSorted((a, b) => a.course.code.localeCompare(b.course.code, undefined, { numeric: true }))
  if (by === 'light') return list.toSorted((a, b) => (hours(a)?.high ?? 999) - (hours(b)?.high ?? 999))
  // A few reviews prove little, so those courses follow the ones with enough, and unrated ones come last.
  const sure = (x: Found) => (!x.rating ? 0 : x.rating.few ? 1 : 2)
  if (by === 'rated') return list.toSorted((a, b) => sure(b) - sure(a) || (sure(a) === 2 ? b.rating!.overall - a.rating!.overall : 0))
  return list
}

export type Group = { id: string; title: string; items: Found[]; /** Starts folded. */ later?: true }
/** Splits results by what the student can do with them, so the useful ones are never buried. */
export function grouped(ctx: Context, list: Found[]): Group[] {
  const { term, uni, audit } = ctx
  const kind = (x: Found) => {
    if (x.planned || x.fit.status === 'taken') return 'have'
    if (x.fit.status === 'blocked') return 'blocked'
    if (offering(uni, x.course, term) === 'unusual') return 'away'
    if (offering(uni, x.course, term) === 'unknown') return 'unknown'
    return x.helping.length ? 'helps' : 'other'
  }
  const by = Map.groupBy(list, kind)
  const group = (id: ReturnType<typeof kind>, title: string, later?: true): Group[] => (by.has(id) ? [{ id, title, items: by.get(id)!, later }] : [])
  return [
    ...group('helps', 'Moves your degree forward'),
    ...group('other', audit ? `Also open to you in ${term.name}` : `Running in ${term.name}`),
    ...group('unknown', 'Open to you, but no usual term is listed', true),
    ...group('away', `Not running in ${term.name}`, true), ...group('blocked', 'Not open to you yet', true), ...group('have', 'Already in your plan or record', true),
  ]
}

/** What each compared course has over the others. Says nothing when values are unknown, equal or rest on few reviews. */
export function strengths(list: Found[]): Map<string, string[]> {
  const out = new Map(list.map((x) => [x.course.code, [] as string[]]))
  if (list.length < 2) return out
  /** The single lowest value, only when every course has one. */
  const lowest = (say: string, value: (x: Found) => number | null | undefined) => {
    const all = list.map(value)
    if (all.some((v) => v === null || v === undefined)) return
    const best = Math.min(...(all as number[]))
    if (all.filter((v) => v === best).length === 1) out.get(list[all.indexOf(best)].course.code)!.push(say)
  }
  const alone = (say: string, test: (x: Found) => boolean) => {
    const own = list.filter(test)
    if (own.length === 1) out.get(own[0].course.code)!.push(say)
  }
  const enough = (x: Found) => (x.rating && !x.rating.few ? x.rating : null)
  // A planned course no longer moves anything forward, because it already counts.
  if (!list.some((x) => x.planned || x.fit.status === 'taken')) alone('Only one that counts toward something you need', (x) => x.helping.length > 0)
  alone('Only one you can take now', (x) => x.fit.status === 'eligible')
  alone('Only one that fits your timetable', (x) => x.fitTimes.state === 'fits')
  lowest('Lightest workload', (x) => hours(x)?.high)
  // One decimal is what students see, so a smaller gap is a tie.
  lowest('Highest rated', (x) => { const r = enough(x); return r && -Number(r.overall.toFixed(1)) })
  lowest('Least difficult', (x) => { const r = enough(x); return r && Number(r.difficulty.toFixed(1)) })
  return out
}

/** Worth comparing with these: same requirement first, then saved, then the same department. */
export function similar(ctx: Context, codes: string[], all: Found[]): Found[] {
  const own = all.filter((x) => codes.includes(x.course.code))
  const shared = needs(ctx).filter((l) => own.some((o) => helps(l, o.course) || l.items.some((i) => i.course === o.course)))
  const score = (x: Found) => Number(shared.some((l) => helps(l, x.course))) * 4
    + Number(ctx.profile.saved.includes(x.course.code)) * 2 + Number(own.some((o) => o.course.dept === x.course.dept))
  return all.filter((x) => !codes.includes(x.course.code) && x.fit.status !== 'taken' && score(x)).toSorted((a, b) => score(b) - score(a))
}
