import { amount, audit, countable, listed, specific, type Audit, type Line } from './audit'
import type { Context } from './context'
import { evaluate, TRUTHS, type Check, type Record_ } from './rules'
import { siblings } from './timetable'
import type { Attempt, Course, Planned, Rule, Scenario, Term, University } from './types'

export type PlanIssue = {
  id: string
  code: string
  term: string
  tone: 'bad' | 'warn' | 'info'
  kind: 'prereq' | 'exclusion' | 'overload' | 'season' | 'taken'
  text: string
  /** One step that settles this without causing a new problem. */
  fix?: { label: string; moveTo?: string; remove?: true }
}

const main = (t: Term) => t.season === 'fall' || t.season === 'winter' || t.season === 'spring'
const at = (uni: University, id: string) => uni.terms.findIndex((t) => t.id === id)
const courseOf = (uni: University, code: string) => uni.courses.find((c) => c.code === code)

/** Published sections confirm a course, and a published term without any is as good as a no. */
export function offering(uni: University, course: Course, term: Term): 'confirmed' | 'usual' | 'unusual' | 'unknown' {
  if (siblings(uni, course.code, term.id).some((s) => s.status !== 'cancelled')) return 'confirmed'
  if (term.published) return 'unusual'
  return !course.seasons.length ? 'unknown' : course.seasons.includes(term.season) ? 'usual' : 'unusual'
}
/** The same in words. One year's timetable is no promise, so it is named as such. */
export const offeringText = (uni: University, course: Course, term: Term) => ({
  confirmed: 'Sections published', usual: uni.seasonsFrom ? `Runs in ${term.season} this year` : 'Usually offered',
  unusual: term.published ? 'No sections' : uni.seasonsFrom ? `Not in ${term.season} this year` : 'Not usually offered', unknown: 'No usual term listed',
})[offering(uni, course, term)]
/** When a course runs, as far as its source says. */
export const runsIn = (uni: University, course: Course) =>
  course.seasons.length ? `${uni.seasonsFrom ? 'Runs this year in' : 'Usually runs in'} ${listed(course.seasons)}` : uni.seasonsFrom ? "Not on this year's timetable" : `${uni.links.catalogue.name} gives no usual term`

/** Terms a student can build now: the published ones, or the next three where no class times exist. */
export const openTerms = (uni: University) => (uni.noSections ? uni.terms.slice(0, 3) : uni.terms.filter((t) => t.published))

/** Goes by dates seen in any term, or by the UofT code, where Y means a full year. */
const allYear = (uni: University, code: string) =>
  uni.sections.some((s) => s.course === code && s.status !== 'cancelled' && s.to && s.to > uni.terms[at(uni, s.term)].end) || (uni.id === 'uoft' && /Y\d$/.test(code))

/** Full-year courses in progress whose second half falls in this term, each with the credits it takes up here. */
export function carried(uni: University, attempts: Attempt[], termId: string): { attempt: Attempt; credits: number }[] {
  const term = uni.terms[at(uni, termId)]
  if (!term || (term.season !== 'winter' && term.season !== 'spring')) return []
  const before = `Fall ${Number(term.start.slice(0, 4)) - 1}`
  return attempts.filter((a) => a.status === 'now' && a.term === before && allYear(uni, a.code))
    .map((attempt) => ({ attempt, credits: (courseOf(uni, attempt.code)?.credits ?? 0) / 2 }))
}
const carry = ({ uni, profile }: Context, term: string) => carried(uni, profile.attempts, term).reduce((t, c) => t + c.credits, 0)

/** Ids of the listed terms a planned course runs in. A full-year course runs in two. */
export function runs(uni: University, p: Planned): string[] {
  const start = at(uni, p.term)
  if (start < 0) return []
  const own = uni.sections.filter((s) => s.course === p.code && s.status !== 'cancelled')
  const here = own.filter((s) => s.term === p.term)
  const picked = here.filter((s) => p.sections.includes(s.id))
  const to = (picked.length ? picked : here).find((s) => s.to)?.to
  const later = uni.terms.slice(start + 1).filter(main)
  if (to) return [p.term, ...later.filter((t) => t.start <= to).map((t) => t.id)]
  return allYear(uni, p.code) && uni.terms[start].season === 'fall' ? [p.term, ...later.slice(0, 1).map((t) => t.id)] : [p.term]
}

type Span = (p: Planned) => string[]
/** Remembers `runs` for one pass, since trying out fixes asks for the same courses many times. */
const spans = (uni: University): Span => {
  const seen = new Map<Planned, string[]>()
  return (p) => seen.get(p) ?? seen.set(p, runs(uni, p)).get(p)!
}

/** Planned credits in one term. A full-year course is split evenly over the terms it runs in. */
const load = (uni: University, span: Span, plan: Planned[], term: string) =>
  plan.reduce((sum, p) => {
    const ids = span(p)
    return sum + (ids.includes(term) ? (courseOf(uni, p.code)?.credits ?? 0) / ids.length : 0)
  }, 0)

const leaves = (rule: Rule): string[] =>
  'course' in rule ? [rule.course] : 'manual' in rule ? [] : ('all' in rule ? rule.all : 'any' in rule ? rule.any : rule.of).flatMap(leaves)
const needsOf = (c: Course | undefined) => (c?.prereq ? [...new Set(leaves(c.prereq))] : [])

export const chain = (uni: University, code: string) => ({
  needs: needsOf(courseOf(uni, code)),
  unlocks: unlockedBy(uni).get(code) ?? [],
})
const reversed = new WeakMap<University, Map<string, string[]>>()
/** Course codes by a course their prerequisites name. University data never changes once loaded. */
function unlockedBy(uni: University) {
  let hit = reversed.get(uni)
  if (!hit) {
    reversed.set(uni, (hit = new Map()))
    for (const c of uni.courses) for (const code of needsOf(c)) hit.set(code, [...(hit.get(code) ?? []), c.code])
  }
  return hit
}

/** The part of a prerequisite that is not settled, in words. */
function gap(c: Check): string {
  if (!c.parts) return c.text.replace(/\.$/, '')
  const nested = (p: Check) => (p.parts && p.parts.length > 1 ? `(${gap(p)})` : gap(p))
  const open = c.parts.filter((p) => p.truth === 'unmet' || p.truth === 'unknown')
  if (c.text !== 'All of these' && c.text !== 'One of these') return `${Number.parseInt(c.text) - (c.parts.length - open.length)} more of these: ${open.map(nested).join(', ')}`
  return open.map(nested).join(c.text === 'All of these' ? ' and ' : ' or ')
}

function prereqIssue({ uni, profile }: Context, ends: Planned[], course: Course, p: Planned): Omit<PlanIssue, 'id' | 'code' | 'term'> | undefined {
  if (!course.prereq) return
  const rule = course.prereq
  const truth = (rec: Record_) => evaluate(uni, rule, rec, p.term)
  const check = truth({ ...profile, plan: ends })
  if (check.truth === 'met' || check.truth === 'conditional') return
  const late = ends.filter((x) => needsOf(course).includes(x.code) && at(uni, x.term) >= at(uni, p.term))
  // An empty term sorts before every real one: would the order alone settle it?
  const sorted = truth({ ...profile, plan: ends.map((x) => (late.includes(x) ? { ...x, term: '' } : x)) })
  const tone = check.truth === 'unmet' ? 'bad' : 'warn'
  if (late.length && TRUTHS.indexOf(sorted.truth) > TRUTHS.indexOf(check.truth))
    return { kind: 'prereq', tone, text: `${course.code} needs ${listed(late.map((x) => x.code))} finished first. In this plan that is not done before ${uni.terms[at(uni, p.term)].name} starts.` }
  return check.truth === 'unmet'
    ? { kind: 'prereq', tone, text: `${course.code} is missing a prerequisite. ${gap(check)}.` }
    : { kind: 'prereq', tone: 'info', text: `Check the prerequisites for ${course.code}. ${gap(check)}.` }
}

function find(ctx: Context, span: Span, plan: Planned[]): PlanIssue[] {
  const { uni, profile } = ctx
  const { items, ignored } = countable(uni, profile.attempts, plan)
  // A prerequisite counts from the term after its last one, so a full-year course can't unlock its own second half.
  const ends = plan.map((x) => ({ ...x, term: span(x).at(-1) ?? x.term }))
  return uni.terms.flatMap((term) => {
    const own = plan.filter((p) => p.term === term.id)
    const out = own.flatMap((p): PlanIssue[] => {
      const course = courseOf(uni, p.code)
      if (!course) return []
      const issue = (i: Omit<PlanIssue, 'id' | 'code' | 'term'>): PlanIssue => ({ id: `${i.kind}:${p.code}:${term.id}`, code: p.code, term: term.id, ...i })
      const counted = items.find((i) => i.course.code === p.code)
      if (counted && counted.stage !== 'planned')
        return [issue({ kind: 'taken', tone: 'warn', text: `${p.code} is already ${counted.stage === 'done' ? 'completed' : 'in progress'}, so planning it again adds no credit.` })]
      const why = !counted && ignored.find((i) => i.code === p.code)?.why
      const season = offering(uni, course, term) === 'unusual'
        && (term.published ? `${p.code} has no sections in ${term.name}.` : `${runsIn(uni, course).replace(/^./, (c) => `${p.code} ${c.toLowerCase()}`)}, not in ${term.season}.`)
      const prereq = prereqIssue(ctx, ends, course, p)
      return [
        ...(why ? [issue({ kind: 'exclusion', tone: 'bad', text: `${p.code} ${why[0].toLowerCase()}${why.slice(1)}` })] : []),
        ...(prereq ? [issue(prereq)] : []),
        ...(season ? [issue({ kind: 'season', tone: 'warn', text: season })] : []),
      ]
    })
    const [credits, max] = [load(uni, span, plan, term.id) + carry(ctx, term.id), term.season === 'summer' ? uni.load.summerMax : uni.load.max]
    // Without a planned course here there is nothing to move.
    if (credits > max && movable(span, plan, term.id).length) out.push({
      id: `overload:${term.id}`, code: movable(span, plan, term.id)[0].code, term: term.id, tone: 'warn', kind: 'overload',
      text: `${term.name} has ${amount(uni, credits)}. The most without special permission is ${amount(uni, max)}.`,
    })
    return out
  })
}

/** Courses that load a term: unlocked first, then those that start in it, newest first. */
const movable = (span: Span, plan: Planned[], term: string) => plan.filter((p) => span(p).includes(term)).reverse()
  .sort((a, b) => Number(!!a.locked) - Number(!!b.locked) || Number(b.term === term) - Number(a.term === term))

// shortcut: every fix re-checks the whole plan (0.7 s for 40 courses with 35 issues), index the plan if real plans get that broken.
export function planIssues(ctx: Context): PlanIssue[] {
  const { uni, profile: { plan } } = ctx
  const span = spans(uni)
  const issues = find(ctx, span, plan)
  // The text holds the credit count, so a move can't make another full term worse.
  const key = (i: PlanIssue) => i.id + i.text
  const known = new Set(issues.map(key))
  const settles = (issue: PlanIssue, next: Planned[]) => {
    const after = find(ctx, span, next)
    return !after.some((i) => i.id === issue.id) && after.every((i) => i.tone === 'info' || known.has(key(i)))
  }
  return issues.map((issue) => {
    if (issue.tone === 'info') return issue
    const codes = issue.kind === 'overload' ? movable(span, plan, issue.term).filter((p) => !p.locked).map((p) => p.code) : [issue.code]
    if (issue.kind !== 'taken' && issue.kind !== 'exclusion')
      for (const code of codes)
        for (const t of uni.terms.slice(at(uni, issue.term) + 1))
          if (settles(issue, plan.map((p) => (p.code === code ? { code, term: t.id, sections: [] } : p))))
            return { ...issue, code, fix: { label: `Move ${code} to ${t.name}`, moveTo: t.id } }
    const code = codes.find((c) => settles(issue, plan.filter((p) => p.code !== c)))
    return code ? { ...issue, code, fix: { label: `Remove ${code}`, remove: true } } : issue
  })
}

export type Projection = { term: Term | null; remaining: number; perTerm: number; text: string; caveats: string[] }

/** When the credits could add up at the student's own pace. An estimate, never a guarantee. */
export function project(ctx: Context): Projection | null {
  const { uni, profile, audit } = ctx
  if (!audit?.total) return null
  const { plan, pace } = profile
  const span = spans(uni)
  const remaining = Math.max(0, audit.total - audit.earned - audit.now - audit.planned)
  // Nothing can finish before the last planned course does.
  let end = Math.max(-1, ...plan.flatMap(span).map((id) => at(uni, id)))
  let open = remaining
  uni.terms.forEach((t, i) => {
    if (open <= 0 || !main(t) || profile.away.includes(t.id)) return
    const room = Math.max(0, pace - load(uni, span, plan, t.id) - carry(ctx, t.id))
    open -= room
    if (room) end = Math.max(end, i)
  })
  const term = open > 0 ? null : (uni.terms[end] ?? null)
  const outstanding = audit.lines.filter((l) => l.status === 'outstanding' && specific(l))
  const manual = audit.lines.filter((l) => l.status === 'needs verification')
  const names = (lines: Line[]) => listed([...new Set(lines.map((l) => l.req.label))])
  const perTerm = `${amount(uni, pace)} a term`
  const more = Math.ceil(open / pace)
  return {
    term, remaining, perTerm: pace,
    text: open > 0 ? `At ${perTerm}, you would need about ${more} more ${more === 1 ? 'term' : 'terms'} after ${uni.terms.at(-1)!.name}. That is beyond the planning window.`
      : !term ? 'Your completed and in-progress courses already reach the credit total.'
      : remaining ? `Estimated finish: ${term.name}, at ${perTerm}.`
      : `Estimated finish: ${term.name}, when your planned courses end.`,
    caveats: [
      ...(audit.now + audit.planned ? ['This assumes you pass everything in progress and planned.'] : []),
      ...(outstanding.length ? [`Still to plan: ${names(outstanding)}. These could take longer than the credits alone suggest.`] : []),
      ...(profile.away.length ? [`This leaves out terms you marked as time away: ${listed(uni.terms.filter((t) => profile.away.includes(t.id)).map((t) => t.name))}.`] : []),
      ...(manual.length ? [`Pathway can't check: ${names(manual)}.`] : []),
      ...audit.warnings.map((w) => w.text),
    ],
  }
}

export type Comparison = {
  /** The plan being edited has the id 'active'. */
  scenario: Scenario & { active: boolean }
  audit: Audit | null
  projection: Projection | null
  /** Credits this plan adds to those completed and in progress. */
  addedCredits: number
  /** Specific requirements with nothing, or not enough, planned. */
  outstanding: Line[]
  courses: string[]
}

export function compareScenarios(ctx: Context): Comparison[] {
  const { uni, profile } = ctx
  const { name, degree, programs, plan, away } = profile
  return [{ id: 'active', name, degree, programs, plan, away, active: true }, ...profile.scenarios.map((s) => ({ ...s, active: false }))].map((scenario) => {
    const rules = uni.degrees.find((d) => d.id === scenario.degree)
    const own = rules ? audit(uni, rules, uni.programs.filter((p) => scenario.programs.includes(p.id)), profile.attempts, scenario.plan) : null
    const { items } = countable(uni, profile.attempts, scenario.plan)
    return {
      scenario, audit: own,
      projection: project({ ...ctx, audit: own, profile: { ...profile, degree: scenario.degree, programs: scenario.programs, plan: scenario.plan, away: scenario.away } }),
      addedCredits: items.reduce((t, i) => t + (i.stage === 'planned' ? i.course.credits : 0), 0),
      outstanding: own?.lines.filter((l) => l.status === 'outstanding' && specific(l)) ?? [],
      courses: scenario.plan.map((p) => p.code),
    }
  })
}
