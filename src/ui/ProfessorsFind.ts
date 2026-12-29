import type { Context } from '../domain/context'
import { facts, type Filters } from '../domain/discover'
import { planCourse, swapSection } from '../domain/edit'
import { reviewsFor, summarise, type Summary } from '../domain/reviews'
import { FILLER, nearly, plain, search } from '../domain/search'
import { check, clashes, components, explain, sets, siblings } from '../domain/timetable'
import type { Instructor, Profile, Review, Section, University } from '../domain/types'

/** Sections someone teaches in a term. Cancelled ones can't be taken. */
export const teaches = (uni: University, id: string, term: string) =>
  uni.sections.filter((s) => s.instructor === id && s.term === term && s.status !== 'cancelled')
const codes = (list: Section[]) => [...new Set(list.map((s) => s.course))]
export const surname = (i: Instructor) => i.name.split(' ').at(-1)!

export const SORTS = { you: 'Most useful to you', rating: 'Highest rated teaching', easier: 'Lowest difficulty', lighter: 'Fewest hours a week', name: 'Name' } as const
export type Sort = keyof typeof SORTS

export type Row = {
  who: Instructor
  /** Course codes taught in the term being planned, the most useful to this student first. */
  now: string[]
  summary: Summary | null
}
export type Group = { title?: string; why?: string; rows: Row[] }

/** People whose name fits come first, then who teaches a matching course now, then who taught one before. */
function matches({ uni, term }: Context, text: string): Map<string, number> {
  const out = new Map<string, number>()
  const q = plain(text)
  const tight = q.replace(/ /g, '')
  if (!tight) return out
  const byCourse = (list: string[]) => {
    for (const i of uni.instructors) {
      if (teaches(uni, i.id, term.id).some((s) => list.includes(s.course))) out.set(i.id, 2)
      else if (list.some((c) => i.taught[c])) out.set(i.id, 1)
    }
    return out
  }
  const code = (c: string) => plain(c).replace(/ /g, '')
  const exact = uni.courses.filter((c) => code(c.code) === tight)
  const near = exact.length ? exact : uni.courses.filter((c) => /\d/.test(tight) && code(c.code).startsWith(tight))
  if (near.length) return byCourse(near.map((c) => c.code))

  const words = q.split(' ').filter((w) => !FILLER.test(w) && !/^(prof|professor|professors|dr)$/.test(w))
  if (!words.length) return out
  const names = (same: (w: string, part: string) => boolean) => uni.instructors.filter((i) => words.every((w) => plain(i.name).split(' ').some((part) => same(w, part))))
  const named = names((w, part) => part.startsWith(w))
  // Guess at typos only when no name matches as typed.
  for (const i of named) out.set(i.id, 3)
  if (out.size) return out
  for (const i of uni.instructors) if (words.every((w) => plain(i.dept).split(' ').some((d) => d.startsWith(w)))) out.set(i.id, 2)
  if (out.size) return out
  for (const i of names((w, part) => w.length > 3 && (nearly(w, part) || nearly(w, part.slice(0, w.length))))) out.set(i.id, 3)
  return out.size ? out : byCourse(search(uni, words.join(' '), term.id).map((c) => c.code))
}

/** How much a course matters to this student right now: planned, saved, or counting toward something unfinished. */
function matter(ctx: Context, code: string) {
  const { profile, term, uni } = ctx
  if (profile.plan.some((p) => p.code === code && p.term === term.id)) return 3
  const { fit, helping } = facts(ctx, uni.courses.find((c) => c.code === code)!)
  if (fit.status === 'taken' || fit.status === 'blocked') return 0
  return profile.saved.includes(code) ? 2 : helping.length ? 1 : 0
}

/** Pulls an average toward the usual one when few reviews are behind it. Used for order only, never shown. */
export const steady = (mean: number, count: number, usual: number) => (mean * count + usual * 5) / (count + 5)

export function findProfs(ctx: Context, f: Filters, sort: Sort): { groups: Group[]; total: number; hidden: { why: string; count: number; off: Partial<Filters> }[] } {
  const { uni, term } = ctx
  const text = f.text.trim()
  const hits = matches(ctx, text)
  const hidden = new Map<string, { why: string; count: number; off: Partial<Filters> }>()
  const rows: Row[] = []
  const worth = new Map<string, number>()
  for (const who of uni.instructors) {
    if (text && !hits.has(who.id)) continue
    const list = teaches(uni, who.id, term.id)
    const now = codes(list).sort((a, b) => matter(ctx, b) - matter(ctx, a))
    const s = summarise(reviewsFor(ctx, { instructor: who.id }))
    worth.set(who.id, now.length ? matter(ctx, now[0]) + 1 : 0)
    const fails: [string, Partial<Filters>][] = []
    if (f.dept.length && !f.dept.includes(who.dept)) fails.push(['in other departments', { dept: [] }])
    if (f.offered && !now.length) fails.push([`not teaching in ${term.name}`, { offered: false }])
    if (f.counts && !now.some((c) => matter(ctx, c))) fails.push(['teaching nothing you still need', { counts: false }])
    if (f.fits && !list.some((x) => { const fit = check(ctx, x); return !clashes(fit) && !fit.unknown })) fails.push(['without a section that fits', { fits: false }])
    if (f.minRating !== null && (!s || s.overall < f.minRating)) fails.push([s ? `rated below ${f.minRating}` : 'without reviews', { minRating: null }])
    if (f.maxDifficulty !== null && (!s || s.difficulty > f.maxDifficulty)) fails.push([s ? `with difficulty above ${f.maxDifficulty}` : 'without reviews', { maxDifficulty: null }])
    if (f.maxHours !== null && (s?.hours == null || s.hours > f.maxHours)) fails.push([s?.hours == null ? 'with unknown workload' : `above ${f.maxHours} hours a week`, { maxHours: null }])
    if (!fails.length) rows.push({ who, now, summary: s })
    else if (fails.length === 1) {
      const [why, off] = fails[0]
      hidden.set(why, { why, off, count: (hidden.get(why)?.count ?? 0) + 1 })
    }
  }

  const usual = summarise(uni.reviews)
  const score = (r: Row, key: 'overall' | 'difficulty' | 'hours') => steady(r.summary![key]!, r.summary!.count, usual![key]!)
  const teaching = (r: Row) => (r.summary ? score(r, 'overall') : usual?.overall ?? 3)
  const byName = (a: Row, b: Row) => surname(a.who).localeCompare(surname(b.who))
  const hit = (r: Row) => hits.get(r.who.id) ?? 0
  const done = (groups: Group[]) => ({ groups: groups.filter((g) => g.rows.length), total: rows.length, hidden: [...hidden.values()].sort((a, b) => b.count - a.count) })
  if (sort === 'name') return done([{ rows: rows.sort(byName) }])
  if (sort === 'you') return done([{ rows: rows.sort((a, b) => hit(b) - hit(a) || worth.get(b.who.id)! - worth.get(a.who.id)! || teaching(b) - teaching(a) || byName(a, b)) }])
  const key = ({ rating: 'overall', easier: 'difficulty', lighter: 'hours' } as const)[sort]
  const known = rows.filter((r) => r.summary && r.summary[key] !== null)
  const way = sort === 'rating' ? -1 : 1
  return done([
    { rows: known.filter((r) => !r.summary!.few).sort((a, b) => way * (score(a, key) - score(b, key)) || byName(a, b)) },
    { title: 'Not ranked: fewer than 5 reviews', why: 'Too few to compare fairly, so these are in order of name.', rows: known.filter((r) => r.summary!.few).sort(byName) },
    { title: key === 'hours' ? 'Not ranked: workload unknown' : 'Not ranked: no reviews yet', rows: rows.filter((r) => !known.includes(r)).sort(byName) },
  ])
}

/** Courses this student may take this term where more than one person teaches, so the choice is theirs. */
export function choices(ctx: Context): { code: string; ids: string[]; why: string }[] {
  const { uni, term } = ctx
  return uni.courses.flatMap((c) => {
    const ids = [...new Set(siblings(uni, c.code, term.id).flatMap((s) => (s.status !== 'cancelled' && s.instructor) || []))]
    const n = ids.length > 1 ? matter(ctx, c.code) : 0
    const { helping, fit } = facts(ctx, c)
    if (!n || (n === 1 && fit.status !== 'eligible')) return []
    return [{ code: c.code, ids, n, why: n === 3 ? 'In your plan' : n === 2 ? 'Saved' : `Counts toward ${helping[0].req.label}` }]
  }).sort((a, b) => b.n - a.n).slice(0, 3)
}

/**
 * Chooses a section and fills in the other parts the course needs, such as a tutorial, with ones that fit.
 * Parts already chosen stay when they can go with it.
 */
export function choose(ctx: Context, s: Section): { edit: (p: Profile) => Profile; say: string } {
  const { uni, profile } = ctx
  const before = profile.plan.find((p) => p.code === s.course)
  const pick = (p: Profile) => swapSection(uni, s.course, s.id)(before?.term === s.term ? p : planCourse(s.course, s.term)(p))
  const all = siblings(uni, s.course, s.term)
  const kept = all.filter((x) => pick(profile).plan.find((p) => p.code === s.course)!.sections.includes(x.id))
  const missing = components(uni, s.course, s.term).filter((c) => !kept.some((x) => x.comp === c))
  const fill = (ok: (x: Section) => boolean): Section[] | undefined =>
    sets(uni, s.course, s.term, (x) => (missing.includes(x.comp) ? ok(x) : kept.includes(x))).next().value
  const set = missing.length ? fill((x) => x.status === 'open' && check(ctx, x).ok) ?? fill((x) => x.status === 'open' && !clashes(check(ctx, x))) : undefined
  const extra = (set ?? []).filter((x) => missing.includes(x.comp))
  const who = uni.instructors.find((i) => i.id === s.instructor)
  const fit = check(ctx, s)
  return {
    edit: (p) => extra.reduce((q, x) => swapSection(uni, s.course, x.id)(q), pick(p)),
    say: `${s.course} ${[s, ...extra].map((x) => x.code).join(' and ')} chosen${who ? ` with ${who.name}` : ''}${fit.ok ? '' : `. ${explain(uni, fit)}`}${missing.length && !set ? `. Still needs ${missing.join(' and ')}` : ''}`,
  }
}

const TOPICS = [['overall', 'Teaching', 0.5], ['clarity', 'Clarity', 0.5], ['organization', 'Organization', 0.5], ['fairness', 'Grading fairness', 0.5], ['difficulty', 'Difficulty', 0.5], ['hours', 'Hours a week', 2]] as const
/** The largest gaps between people with enough reviews to compare, highest first in each. */
export function contrasts(people: { name: string; summary: Summary | null }[]): { topic: string; text: string }[] {
  const known = people.filter((p) => p.summary && !p.summary.few)
  return TOPICS.flatMap(([key, topic, least]) => {
    const list = known.flatMap((p) => { const v = p.summary![key]; return v === null ? [] : [{ name: p.name, v }] }).sort((a, b) => b.v - a.v)
    if (list.length < 2) return []
    const gap = (list[0].v - list.at(-1)!.v) / least
    return gap >= 1 ? [{ topic, gap, text: list.map((x) => `${x.name} ${key === 'hours' ? `about ${Math.round(x.v)}` : x.v.toFixed(1)}`).join(', ') }] : []
  }).sort((a, b) => b.gap - a.gap).slice(0, 3)
}

/** Replaces the review with the same id, or the one for the same person, course and term: each counts once. */
export const saveReview = (r: Review) => (p: Profile): Profile => ({
  ...p, reviews: [...p.reviews.filter((x) => x.id !== r.id && !(x.instructor === r.instructor && x.course === r.course && x.term === r.term)), r],
})
export const deleteReview = (id: string) => (p: Profile): Profile => ({ ...p, reviews: p.reviews.filter((r) => r.id !== id) })

/** Difficulty in words. It says how demanding a course felt, not how well it was taught. */
export const difficultyWord = (n: number) => (n < 2.5 ? 'Easier' : n < 3.5 ? 'Moderate' : 'Demanding')
