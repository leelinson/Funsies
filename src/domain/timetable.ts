import type { Context } from './context'
import { dropCourse, toggleLock } from './edit'
import { reviewsFor, summarise } from './reviews'
import type { Block, Day, Meeting, Profile, Section, Term, University } from './types'

export type Metrics = { days: number; earliest: number | null; latest: number | null; gaps: number }
export type Schedule = {
  name: string
  /** Includes full-year courses from another term that are still running. */
  sections: Section[]
  metrics: Metrics
  unknown: string[]
  misses: string[]
  /** Mean of the demo teaching averages of the instructors who have one. */
  rating: number | null
  /** Rushed walks a week, counted even when the student does not mind them. */
  tight: number
}
export type Fix = { label: string; apply: (p: Profile) => Profile }
export type Result = {
  schedules: Schedule[]
  /** True only when every combination was checked or ruled out. */
  complete: boolean
  /** Changes that would each make a schedule possible. */
  fixes: Fix[]
  problems: string[]
}
/** `from` and `to` are the two classes in walking order. `section` is the one that is not being checked. */
export type Tight = { section: Section; from: Section; to: Section; need: number; have: number; day: Day }
/** `ok` is false for anything worth telling the student. Only `clashes` makes a section impossible. */
export type Fit = { overlaps: Section[]; block?: Block; tight: Tight[]; unknown: boolean; ok: boolean }

const DAY_MS = 86_400_000
const span = (s: Section, terms: Term[]) => {
  const t = terms.find((t) => t.id === s.term)!
  return [s.from ?? t.start, s.to ?? t.end]
}

/** Weeks alternate without a break from a fixed Monday. This is not the ISO week number, which can repeat a parity at New Year. */
export const weekParity = (ms: number) => (Math.floor((ms / DAY_MS + 3) / 7) % 2 ? 'odd' : 'even')

/** Do two meetings share a real date? */
function sameDate(a: Meeting, sa: string[], b: Meeting, sb: string[]) {
  if (a.day !== b.day) return false
  if (a.weeks && b.weeks && a.weeks !== b.weeks) return false
  const from = Date.parse(sa[0] > sb[0] ? sa[0] : sb[0])
  const to = Date.parse(sa[1] < sb[1] ? sa[1] : sb[1])
  return firstDate(a.day, a.weeks ?? b.weeks, from) <= to
}

/** First date on or after `from` that falls on this weekday, in the right alternating week. */
export function firstDate(day: Day, weeks: Meeting['weeks'], from: number) {
  let d = from + ((day - new Date(from).getUTCDay() + 7) % 7) * DAY_MS
  if (weeks && weekParity(d) !== weeks) d += 7 * DAY_MS
  return d
}

export function clash(a: Section, b: Section, terms: Term[]): boolean {
  if (a.id === b.id || !Array.isArray(a.meetings) || !Array.isArray(b.meetings)) return false
  const [sa, sb] = [span(a, terms), span(b, terms)]
  return a.meetings.some((m) => (b.meetings as Meeting[]).some((n) => m.start < n.end && n.start < m.end && sameDate(m, sa, n, sb)))
}

const lookup = new WeakMap<University, { ids: Map<string, Section>; groups: Map<string, Section[]> }>()
/** Sections by id and by course and term. University data never changes once loaded. */
function indexed(uni: University) {
  let hit = lookup.get(uni)
  if (!hit) {
    hit = { ids: new Map(uni.sections.map((s) => [s.id, s])), groups: Map.groupBy(uni.sections, (s) => `${s.course}|${s.term}`) }
    lookup.set(uni, hit)
  }
  return hit
}
/** Seats as last read, in words. Nothing when the source gave no numbers. */
export const seatText = (uni: University, s: Section) => {
  if (!s.seats) return ''
  const [taken, of, waiting] = s.seats
  const on = new Date(uni.dataAsOf).toLocaleDateString('en-CA', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  return `${s.status === 'unknown' ? `${taken} enrolled, no seat limit listed` : `${taken} of ${of} seats taken`}${waiting ? `, ${waiting} on the waitlist` : ''} on ${on}`
}

export const siblings = (uni: University, code: string, term: string) => indexed(uni).groups.get(`${code}|${term}`) ?? []

/** Picked sections with classes between two dates, whichever term they were planned in. */
const during = (uni: University, profile: Profile, [from, to]: string[], except?: string) =>
  profile.plan.filter((p) => p.code !== except).flatMap((p) => p.sections).flatMap((id) => {
    const s = indexed(uni).ids.get(id)
    if (!s || s.status === 'cancelled') return []
    const [a, b] = span(s, uni.terms)
    return a <= to && from <= b ? [s] : []
  })

export function running(uni: University, profile: Profile, term: string, except?: string): Section[] {
  const t = uni.terms.find((t) => t.id === term)
  return t ? during(uni, profile, [t.start, t.end], except) : []
}

/** Null when a room is not announced, or the distance is not in the data. */
export function walkMinutes(uni: University, a: Section, b: Section): number | null {
  if (!a.place || !b.place) return null
  if (a.place === b.place) return 0
  const [x, y] = [a.place, b.place].map((id) => uni.places.find((p) => p.id === id)?.area)
  if (!x || !y) return null
  return x === y ? uni.walkWithin : uni.walk[[x, y].sort().join('|')] ?? null
}

/** Breaks shorter than the walk. */
function rushed(uni: University, a: Section, b: Section): Tight[] {
  const need = walkMinutes(uni, a, b)
  if (!need || !Array.isArray(a.meetings) || !Array.isArray(b.meetings)) return []
  const [sa, sb] = [span(a, uni.terms), span(b, uni.terms)]
  const theirs = b.meetings
  return a.meetings.flatMap((m) => theirs.flatMap((n) => {
    const gap = Math.max(n.start - m.end, m.start - n.end)
    const have = gap + (uni.endsEarly ?? 0)
    if (gap < 0 || have >= need || !sameDate(m, sa, n, sb)) return []
    const [from, to] = m.start < n.start ? [a, b] : [b, a]
    return [{ section: b, from, to, need, have, day: m.day }]
  }))
}

/** By default compares with every other planned class that shares dates with this section. */
export function check(ctx: Context, section: Section, against?: Section[]): Fit {
  const { uni, profile } = ctx
  const others = against ?? during(uni, profile, span(section, uni.terms), section.course)
  const overlaps = others.filter((o) => clash(section, o, uni.terms))
  const block = hitsBlock(section, profile.blocks)
  const tight = profile.prefs.travel ? others.flatMap((o) => (o.id === section.id ? [] : rushed(uni, section, o))) : []
  const unknown = section.meetings === 'tba'
  return { overlaps, block, tight, unknown, ok: !overlaps.length && !block && !tight.length && !unknown }
}

/** Empty when everything fits. */
export function explain(uni: University, fit: Fit): string {
  const [first, ...more] = [...fit.overlaps.map((s) => `${s.course} ${s.code}`), ...(fit.block ? [fit.block.label] : [])]
  if (first) return `Overlaps ${first}${more.length > 1 ? ` and ${more.length} more` : more.length ? ` and ${more[0]}` : ''}`
  if (fit.tight.length) {
    const t = fit.tight.reduce((a, b) => (b.need - b.have > a.need - a.have ? b : a))
    const place = (s: Section) => uni.places.find((p) => p.id === s.place)!.name
    return `${t.have ? `Only ${t.have} minutes` : 'No time'} to get from ${place(t.from)} to ${place(t.to)}`
  }
  return fit.unknown ? 'Time not announced yet' : ''
}

export const hitsBlock = (s: Section, blocks: Block[]) =>
  Array.isArray(s.meetings)
    ? blocks.find((b) => (s.meetings as Meeting[]).some((m) => b.days.includes(m.day) && m.start < b.end && b.start < m.end))
    : undefined

/**
 * Can these sections of a course be taken together? Pass all its sections in `siblings` when it has three or
 * more components: a lecture that names only its tutorials then says nothing about labs.
 */
export const linked = (a: Section, b: Section, siblings?: Section[]) => {
  const allows = (x: Section, y: Section) =>
    !x.links || x.links.includes(y.code) || (!!siblings && !siblings.some((s) => s.comp === y.comp && x.links!.includes(s.code)))
  return a.course !== b.course || a.comp === b.comp || (allows(a, b) && allows(b, a))
}

export const components = (uni: University, code: string, term: string) => [
  ...new Set(siblings(uni, code, term).map((s) => s.comp)),
]

/** Every complete set of sections for one course: one per component, linked, not overlapping itself, each passing `ok`. */
export function* sets(uni: University, code: string, term: string, ok: (s: Section) => boolean): Generator<Section[]> {
  const all = siblings(uni, code, term)
  const slots = components(uni, code, term).map((comp) => all.filter((s) => s.comp === comp && s.status !== 'cancelled' && ok(s)))
  function* go(pick: Section[]): Generator<Section[]> {
    if (pick.length === slots.length) return void (yield pick)
    for (const s of slots[pick.length])
      if (pick.every((x) => linked(x, s, all) && !clash(x, s, uni.terms))) yield* go([...pick, s])
  }
  if (slots.length && slots.every((s) => s.length)) yield* go([])
}

function shape(sections: Section[]) {
  const byDay: Meeting[][] = [[], [], [], [], [], []]
  for (const s of sections) if (Array.isArray(s.meetings)) for (const m of s.meetings) byDay[m.day].push(m)
  let [days, earliest, latest, gaps, longest] = [0, Infinity, -Infinity, 0, 0]
  for (const list of byDay) {
    if (!list.length) continue
    days++
    if (list.length > 1) list.sort((a, b) => a.start - b.start)
    let end = list[0].start
    for (const m of list) {
      if (m.start > end) {
        gaps += m.start - end
        longest = Math.max(longest, m.start - end)
      }
      end = Math.max(end, m.end)
    }
    earliest = Math.min(earliest, list[0].start)
    latest = Math.max(latest, end)
  }
  return { byDay, days, earliest, latest, gaps, longest }
}
type Shape = ReturnType<typeof shape>

export function measure(sections: Section[]): Metrics {
  const { days, earliest, latest, gaps } = shape(sections)
  return { days, earliest: days ? earliest : null, latest: days ? latest : null, gaps }
}

/** Preferred instructors who teach this part of the course, when this section is not one of theirs. */
function passedOver({ uni, profile }: Context, s: Section) {
  const { instructors } = profile.prefs
  if (!instructors.length || (s.instructor && instructors.includes(s.instructor))) return []
  return instructors.filter((id) => siblings(uni, s.course, s.term).some((x) => x.comp === s.comp && x.status !== 'cancelled' && x.instructor === id))
}
const nameOf = (uni: University, id?: string) => uni.instructors.find((i) => i.id === id)?.name ?? 'an unnamed instructor'
const walks = (uni: University, sections: Section[]) =>
  sections.reduce((t, a, i) => t + sections.slice(i + 1).reduce((n, b) => n + rushed(uni, a, b).length, 0), 0)

/** Preferences these sections do not meet. */
export function missed(ctx: Context, sections: Section[]): string[] {
  const { prefs } = ctx.profile
  const m = shape(sections)
  const tight = prefs.travel ? walks(ctx.uni, sections) : 0
  return [
    ...prefs.daysOff.filter((d) => m.byDay[d].length).map((d) => `Has ${DAY_NAMES[d]} classes`),
    ...(prefs.notBefore !== null && m.earliest < prefs.notBefore ? [`Starts before ${clock(prefs.notBefore)}`] : []),
    ...(prefs.notAfter !== null && m.latest > prefs.notAfter ? [`Ends after ${clock(prefs.notAfter)}`] : []),
    ...(prefs.maxGap !== null && m.longest > prefs.maxGap ? [`Has a break longer than ${duration(prefs.maxGap)}`] : []),
    ...(tight ? [`Has ${tight === 1 ? 'a rushed walk' : `${tight} rushed walks`} between classes`] : []),
    ...sections.flatMap((s) => {
      const ids = passedOver(ctx, s)
      return ids.length ? [`${s.course} ${s.code} is not with ${ids.map((id) => nameOf(ctx.uni, id)).join(' or ')}`] : []
    }),
  ]
}

const averages = (ctx: Context, sections: Section[]) =>
  new Map([...new Set(sections.flatMap((s) => s.instructor ?? []))].flatMap((id): [string, number][] => {
    const summary = summarise(reviewsFor(ctx, { instructor: id }))
    return summary ? [[id, summary.overall]] : []
  }))
const mean = (sections: Section[], average: Map<string, number>) => {
  const rated = [...new Set(sections.map((s) => s.instructor))].flatMap((id) => (id && average.get(id)) || [])
  return rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null
}

/** One section has to be picked from each slot. The rest are the most any of its sections could add. */
type Slot = { list: Section[]; minutes: number; meetings: number; rating: number }
/** Lowest score still reachable from a partial pick. Lower is better. */
type Goal = (pick: Section[], left: Slot[], tight: number) => number
type Pair = (a: Section, b: Section) => number

/** Branch and bound: picks one section per slot. Without a goal it stops at the first set that fits. */
function solve(slots: Slot[], pair: Pair, limit: number, goal?: Goal, seeds: Section[][] = []) {
  let best: { score: number; pick: Section[] } | undefined
  const total = (pick: Section[]) => pick.reduce((t, a, i) => t + pick.slice(i + 1).reduce((n, b) => n + pair(a, b), 0), 0)
  if (goal) for (const pick of seeds) {
    const score = goal(pick, [], total(pick))
    if (!best || score < best.score) best = { score, pick }
  }
  let steps = 0
  const go = (pick: Section[], left: Slot[], tight: number): void => {
    if ((best && !goal) || steps > limit || ++steps > limit) return
    const score = goal ? goal(pick, left, tight) : 0
    if (best && score >= best.score) return
    if (!left.length) return void (best = { score, pick })
    const slot = left.reduce((a, b) => (b.list.length < a.list.length ? b : a))
    const rest = left.filter((x) => x !== slot)
    for (const s of slot.list) {
      const next: Slot[] = []
      for (const x of rest) {
        const list = x.list.filter((o) => pair(s, o) >= 0)
        if (!list.length) break
        next.push({ ...x, list })
      }
      if (next.length === rest.length) go([...pick, s], next, pick.reduce((t, x) => t + pair(x, s), tight))
    }
  }
  if (slots.every((s) => s.list.length)) {
    const ordered = goal ? slots.map((x) => {
      const scores = new Map(x.list.map((s) => [s, goal([s], [], 0)]))
      return { ...x, list: [...x.list].sort((a, b) => scores.get(a)! - scores.get(b)!) }
    }) : slots
    go([], ordered, 0)
  }
  return { best, complete: steps <= limit }
}

/** A course to place, or one from another term whose sections are already settled. */
type Wanted = { code: string; locked: string[]; fixed?: Section[] }

/** `limit` caps the search steps for each goal, which keeps this quick enough for the browser's main thread. */
export function generate(ctx: Context, { limit = 4_000 }: { limit?: number } = {}): Result {
  const { uni, profile, term } = ctx
  const { prefs, plan } = profile
  const own = plan.filter((p) => p.term === term.id)
  if (!own.length) return { schedules: [], complete: true, fixes: [], problems: ['Add a course first.'] }

  const now = running(uni, profile, term.id).filter((s) => s.term !== term.id)
  const settled = new Set(now)
  // A full-year course here also has to fit around what is planned after this term.
  const elsewhere = plan.filter((p) => p.term !== term.id).flatMap((p) => p.sections)
    .flatMap((id) => indexed(uni).ids.get(id) ?? []).filter((s) => !settled.has(s) && s.status !== 'cancelled')
  const wanted: Wanted[] = [
    ...own.map((p) => ({ code: p.code, locked: p.locked ? p.sections : [] })),
    ...[...new Set(now.map((s) => s.course))].map((code) => ({ code, locked: [], fixed: now.filter((s) => s.course === code) })),
  ]
  // Planned in another term and still running here, but with no section picked, so its times are a guess.
  const unplaced = plan.filter((p) => p.term !== term.id && !p.sections.length && siblings(uni, p.code, p.term).some((s) => {
    const [from, to] = span(s, uni.terms)
    return from <= term.end && term.start <= to
  })).map((p) => p.code)

  const average = averages(ctx, [...own.flatMap((p) => siblings(uni, p.code, term.id)), ...now])
  const cache = new Map<Section, Map<Section, number>>()
  const pair: Pair = (a, b) => {
    let row = cache.get(a)
    if (!row) cache.set(a, (row = new Map()))
    let value = row.get(b)
    if (value === undefined) {
      const fits = (settled.has(a) && settled.has(b)) || (linked(a, b, siblings(uni, a.course, a.term)) && !clash(a, b, uni.terms))
      row.set(b, (value = fits ? rushed(uni, a, b).length : -1))
    }
    return value
  }

  type Setup = { want?: Wanted[]; blocks?: Block[]; avoidFull?: boolean }
  /** What can be picked per component. No published sections gives one empty slot, so nothing fits. */
  const choices = (w: Wanted, blocks: Block[], avoidFull: boolean, around = elsewhere): Section[][] => {
    if (w.fixed) return w.fixed.map((s) => [s])
    const all = siblings(uni, w.code, term.id)
    const out = components(uni, w.code, term.id).map((comp) => {
      const list = all.filter((s) => s.comp === comp)
      const locked = list.filter((s) => w.locked.includes(s.id))
      return (locked.length ? locked : list).filter((s) =>
        s.status !== 'cancelled' && !(avoidFull && s.status === 'full') && !hitsBlock(s, blocks) && !around.some((o) => clash(s, o, uni.terms)))
    })
    return out.length ? out : [[]]
  }
  const minutes = (s: Section) => (Array.isArray(s.meetings) ? s.meetings.reduce((t, m) => t + m.end - m.start, 0) : 0)
  const run = ({ want = wanted, blocks = profile.blocks, avoidFull = prefs.avoidFull }: Setup, goal?: Goal, seeds?: Section[][]) =>
    solve(want.flatMap((w) => choices(w, blocks, avoidFull)).map((list) => ({
      list,
      minutes: Math.max(0, ...list.map(minutes)),
      meetings: Math.max(0, ...list.map((s) => (Array.isArray(s.meetings) ? s.meetings.length : 0))),
      rating: Math.max(0, ...list.map((s) => average.get(s.instructor ?? '') ?? 0)),
    })), pair, limit, goal, seeds)

  /** Highest mean teaching average the remaining slots still allow. */
  const reachable = (pick: Section[], left: Slot[]) => {
    const rated = new Set(pick.map((s) => s.instructor).filter((id) => id && average.has(id)))
    let [sum, n] = [0, rated.size]
    for (const id of rated) sum += average.get(id!)!
    for (const r of left.map((x) => x.rating).sort((a, b) => b - a)) {
      if (!r || (n && r <= sum / n)) break
      sum += r
      n++
    }
    return n ? sum / n : 0
  }
  const goals: { name: string; score: (m: Shape, gaps: number, pick: Section[], left: Slot[]) => number }[] = [
    { name: 'Most compact', score: (m, gaps) => m.days * 10_000 + gaps },
    { name: 'Latest starts', score: (m, gaps) => -Math.min(m.earliest, 1440) * 10_000 + gaps },
    { name: 'Smallest gaps', score: (m, gaps) => gaps * 10 + m.days },
    // Without any ratings there is nothing to compare instructors by.
    ...(average.size ? [{ name: 'Best instructor fit', score: (_: Shape, gaps: number, pick: Section[], left: Slot[]) => -reachable(pick, left) * 1e6 + gaps / 1e4 }] : []),
    { name: 'Earliest finish', score: (m, gaps) => Math.max(m.latest, 0) * 10_000 + gaps },
  ]
  const passed = new Map<Section, number>()
  const costs = goals.map(({ score }): Goal => (pick, left, tight) => {
    const m = shape(pick)
    let [fill, more, tba, misses] = [0, 0, 0, 0]
    // Later classes can fill or split today's breaks, by their own length and number at most.
    for (const x of left) {
      fill += x.minutes
      more += x.meetings
    }
    for (const s of pick) {
      if (s.meetings === 'tba') tba++
      let over = passed.get(s)
      if (over === undefined) passed.set(s, (over = passedOver(ctx, s).length ? 1 : 0))
      misses += over
    }
    for (const d of prefs.daysOff) if (m.byDay[d].length) misses++
    if (prefs.notBefore !== null && m.earliest < prefs.notBefore) misses++
    if (prefs.notAfter !== null && m.latest > prefs.notAfter) misses++
    if (prefs.maxGap !== null && (m.longest - fill) / (more + 1) > prefs.maxGap) misses++
    if (prefs.travel && tight) misses++
    // An unannounced time meets no preference, so it never beats a known one.
    return 1e13 * tba + 1e11 * misses + (prefs.travel ? 1e9 * tight : 0) + score(m, Math.max(0, m.gaps - fill), pick, left)
  })

  const found: Section[][] = []
  let complete = true
  for (const goal of costs) {
    const r = run({}, goal, found)
    complete &&= r.complete
    if (r.best) found.push(r.best.pick)
  }
  if (found.length) {
    const schedules: Schedule[] = []
    const key = (s: Section[]) => s.map((x) => x.id).sort().join()
    goals.forEach(({ name }, i) => {
      // A search cut short for one goal may be beaten by what a later goal found.
      const cost = (s: Section[]) => costs[i](s, [], walks(uni, s))
      const pick = found.reduce((a, b) => (cost(b) < cost(a) ? b : a))
      const same = schedules.find((s) => key(s.sections) === key(pick))
      if (same) same.name += `, ${name.toLowerCase()}`
      else schedules.push({
        name, sections: pick, metrics: measure(pick), misses: missed(ctx, pick), rating: mean(pick, average), tight: walks(uni, pick),
        unknown: [...pick.filter((s) => s.meetings === 'tba').map((s) => `${s.course} ${s.code}`), ...unplaced],
      })
    })
    return { schedules, complete, fixes: [], problems: [] }
  }

  // Nothing fits: try undoing one thing at a time, smallest change first.
  const fixes: Fix[] = []
  for (const w of wanted)
    if (w.locked.length && run({ want: wanted.map((x) => (x === w ? { ...x, locked: [] } : x)) }).best) fixes.push({ label: `Unlock ${w.code}`, apply: toggleLock(w.code) })
  if (prefs.avoidFull && run({ avoidFull: false }).best)
    fixes.push({ label: 'Include full sections', apply: (p) => ({ ...p, prefs: { ...p.prefs, avoidFull: false } }) })
  for (const b of profile.blocks)
    if (run({ blocks: profile.blocks.filter((x) => x !== b) }).best) fixes.push({ label: `Free up "${b.label}"`, apply: (p) => ({ ...p, blocks: p.blocks.filter((x) => x.id !== b.id) }) })
  for (const w of wanted) {
    const want = wanted.filter((x) => x !== w)
    if (want.some((x) => !x.fixed) && run({ want }).best) fixes.push({ label: `Remove ${w.code}`, apply: dropCourse(w.code) })
  }

  const impossible = (want: Wanted[]) => { const r = run({ want }); return r.complete && !r.best }
  const alone = wanted.filter((w) => impossible([w]))
  const problems = alone.map((w) => {
    if (!components(uni, w.code, term.id).length) return `${w.code} has no published sections this term.`
    return choices(w, profile.blocks, prefs.avoidFull, []).every((c) => c.length) && choices(w, profile.blocks, prefs.avoidFull).some((c) => !c.length)
      ? `Every section of ${w.code} overlaps a course you planned in another term.`
      : `No available section of ${w.code} fits on its own.`
  })
  const others = wanted.filter((w) => !alone.includes(w))
  others.forEach((a, i) => others.slice(i + 1).forEach((b) => {
    if (impossible([a, b])) problems.push(`${a.code} and ${b.code} overlap in every combination your locks and busy times allow.`)
  }))
  return { schedules: [], complete, fixes, problems }
}

/** Alternatives for a planned course while every other course stays as it is. A lock does not hide them. */
export function swaps(ctx: Context, code: string): { sections: Section[]; why: string }[] {
  const { uni, profile } = ctx
  const planned = profile.plan.find((p) => p.code === code)
  if (!planned) return []
  const current = planned.sections.flatMap((id) => indexed(uni).ids.get(id) ?? [])
  const rest = running(uni, profile, planned.term, code)
  const free = (s: Section) => {
    const fit = check(ctx, s)
    return !fit.overlaps.length && !fit.block && !(profile.prefs.avoidFull && s.status === 'full')
  }
  const before = shape([...rest, ...current])
  const average = averages(ctx, siblings(uni, code, planned.term))
  const teaching = (list: Section[]) => mean(list, average)
  const beforeWalks = walks(uni, [...rest, ...current])
  const broken = current.flatMap((s) => check(ctx, s).overlaps)[0]

  const why = (list: Section[]) => {
    const fresh = list.filter((s) => !planned.sections.includes(s.id))
    if (fresh.some((s) => s.meetings === 'tba')) return 'Time not announced yet, so it may still overlap'
    const after = shape([...rest, ...list])
    if (current.length) {
      if (broken) return `No longer overlaps ${broken.course} ${broken.code}`
      if (current.some((s) => s.status === 'full') && list.every((s) => s.status === 'open')) return 'Has open seats'
      // Comparing days and hours says nothing while the current time is unknown.
      if (current.every((s) => s.meetings !== 'tba')) {
        const freed = ([1, 2, 3, 4, 5] as Day[]).find((d) => before.byDay[d].length && !after.byDay[d].length)
        if (freed) return `Frees up ${DAY_NAMES[freed]}`
        if (after.days && after.earliest >= before.earliest + 30) return `First class at ${clock(after.earliest)} instead of ${clock(before.earliest)}`
        if (after.days && after.latest <= before.latest - 30) return `Done by ${clock(after.latest)} instead of ${clock(before.latest)}`
        if (walks(uni, [...rest, ...list]) < beforeWalks) return 'Avoids a rushed walk'
        if (after.gaps <= before.gaps - 30) return `${duration(before.gaps - after.gaps)} less waiting between classes`
      }
    }
    const [now, then] = [teaching(list), teaching(current)]
    const lead = fresh.find((s) => s.instructor && average.has(s.instructor))
    if (lead && now !== null && now > (then ?? 5)) {
      const summary = summarise(reviewsFor(ctx, { instructor: lead.instructor }))!
      return `With ${nameOf(uni, lead.instructor)}, rated ${summary.overall.toFixed(1)} from ${summary.count} demo ${summary.count === 1 ? 'review' : 'reviews'}`
    }
    return fresh.map((s) => `${s.code}: ${when(s)}`).join('. ')
  }
  const score = (list: Section[]) => {
    const all = [...rest, ...list]
    const m = shape(all)
    return 1e9 * list.filter((s) => s.meetings === 'tba').length + 1e8 * list.filter((s) => s.status === 'full').length
      + 1e6 * missed(ctx, all).length + m.days * 1e4 + m.gaps - (teaching(list) ?? 0)
  }
  const options = [...sets(uni, code, planned.term, free)]
    .filter((list) => list.some((s) => !planned.sections.includes(s.id)))
    .map((sections) => ({ sections, score: score(sections) })).sort((a, b) => a.score - b.score)
    .map(({ sections }) => ({ sections, why: why(sections) }))
  // Four tutorials with the same benefit are one idea, so different benefits go first.
  const distinct = options.filter((o, i) => options.findIndex((x) => x.why === o.why) === i)
  return [...distinct, ...options.filter((o) => !distinct.includes(o))].slice(0, 4)
}

export const DAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']
export const DAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const duration = (min: number) => {
  const [h, m] = [Math.floor(min / 60), min % 60]
  return [h && `${h} ${h === 1 ? 'hour' : 'hours'}`, m && `${m} minutes`].filter(Boolean).join(' ') || '0 minutes'
}
export function clock(min: number) {
  const h = Math.floor(min / 60) % 24
  const m = min % 60
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`
}
export function when(s: Section): string {
  if (s.meetings === 'tba') return 'Time not announced'
  if (s.meetings === 'async') return 'Online, no set time'
  const by = new Map<string, string[]>()
  for (const m of s.meetings) {
    const key = `${clock(m.start)} to ${clock(m.end)}${m.weeks ? ` (${m.weeks} weeks)` : ''}`
    by.set(key, [...(by.get(key) ?? []), DAYS[m.day]])
  }
  return [...by].map(([t, d]) => `${d.join(', ')} ${t}`).join('; ')
}

/** What a section has to fit around if it is chosen, including the parts of its own course that would stay. */
export function around({ uni, profile, term }: Context, s: Section): Section[] {
  const own = siblings(uni, s.course, s.term)
  const kept = running(uni, profile, term.id).filter((x) => x.course === s.course && x.comp !== s.comp && linked(x, s, own))
  return [...running(uni, profile, term.id, s.course), ...kept]
}

/** An overlap with a class or a commitment, as opposed to a rushed walk or an unknown time. */
export const clashes = (fit: Fit) => fit.overlaps.length > 0 || !!fit.block
