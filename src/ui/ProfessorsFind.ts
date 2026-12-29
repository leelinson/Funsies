import type { Context } from '../domain/context'
import { facts, type Filters } from '../domain/discover'
import { courseOf } from '../domain/rules'
import { FILLER, nearly, plain, search } from '../domain/search'
import { check, clashes, siblings } from '../domain/timetable'
import type { Instructor, Section, University } from '../domain/types'

/** Sections someone teaches in a term. Cancelled ones can't be taken. */
const index = new WeakMap<Section[], Map<string, Section[]>>()
export const teaches = (uni: University, id: string, term: string) => {
  let map = index.get(uni.sections)
  if (!map) {
    index.set(uni.sections, (map = new Map()))
    for (const s of uni.sections) for (const who of new Set([s.instructor ?? [], s.also ?? []].flat())) map.set(who, [...(map.get(who) ?? []), s])
  }
  return (map.get(id) ?? []).filter((s) => s.term === term && s.status !== 'cancelled')
}
const codes = (list: Section[]) => [...new Set(list.map((s) => s.course))]
export const surname = (i: Instructor) => i.name.split(' ').at(-1)!

export const SORTS = { you: 'Most useful to you', name: 'Name' } as const
export type Sort = keyof typeof SORTS

export type Row = {
  who: Instructor
  /** Course codes taught in the term being planned, the most useful to this student first. */
  now: string[]
}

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
  const { fit, helping } = facts(ctx, courseOf(uni, code)!)
  if (fit.status === 'taken' || fit.status === 'blocked') return 0
  return profile.saved.includes(code) ? 2 : helping.length ? 1 : 0
}

export function findProfs(ctx: Context, f: Filters, sort: Sort): { rows: Row[]; total: number; hidden: { why: string; count: number; off: Partial<Filters> }[] } {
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
    worth.set(who.id, now.length ? matter(ctx, now[0]) + 1 : 0)
    const fails: [string, Partial<Filters>][] = []
    if (f.dept.length && !f.dept.includes(who.dept)) fails.push(['in other departments', { dept: [] }])
    if (f.offered && !now.length) fails.push([`not teaching in ${term.name}`, { offered: false }])
    if (f.counts && !now.some((c) => matter(ctx, c))) fails.push(['teaching nothing you still need', { counts: false }])
    if (f.fits && !list.some((x) => { const fit = check(ctx, x); return !clashes(fit) && !fit.unknown })) fails.push(['without a section that fits', { fits: false }])
    if (!fails.length) rows.push({ who, now })
    else if (fails.length === 1) {
      const [why, off] = fails[0]
      hidden.set(why, { why, off, count: (hidden.get(why)?.count ?? 0) + 1 })
    }
  }

  const byName = (a: Row, b: Row) => surname(a.who).localeCompare(surname(b.who))
  const hit = (r: Row) => hits.get(r.who.id) ?? 0
  rows.sort(sort === 'name' ? byName : (a, b) => hit(b) - hit(a) || worth.get(b.who.id)! - worth.get(a.who.id)! || byName(a, b))
  return { rows, total: rows.length, hidden: [...hidden.values()].sort((a, b) => b.count - a.count) }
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
