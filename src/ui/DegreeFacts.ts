import { audit, left, specific, type Audit, type Line } from '../domain/audit'
import type { Context } from '../domain/context'
import { chain, offering, planIssues, project, runs, type PlanIssue } from '../domain/roadmap'
import type { Attempt, Planned, Profile, Program, Season, Term, University } from '../domain/types'

export type Cell = { key: string; name: string; season: Season; /** Missing for terms that are over. */ term?: Term; attempts: Attempt[] }
/** One academic year: fall, then January with the winter or spring term, then summer. */
export type Year = { from: number; columns: [Cell[], Cell[], Cell[]] }

const ORDER: Season[] = ['january', 'winter', 'spring', 'summer', 'fall']
const column = (s: Season) => (s === 'fall' ? 0 : s === 'summer' ? 2 : 1)
const startOf = (season: Season, year: number) => (season === 'fall' ? year : year - 1)
const parse = (name = '') => {
  const [, word, year] = /^([a-z]+) (\d{4})$/i.exec(name.trim()) ?? []
  const season = ORDER.find((s) => s === word?.toLowerCase())
  return season && { season, year: Number(year) }
}

/** Past and future terms in one line. Attempts whose term is missing or can't be read come back as `undated`. */
export function years(uni: University, attempts: Attempt[]): { years: Year[]; undated: Attempt[] } {
  const cells = new Map<string, Cell & { year: number }>()
  const undated: Attempt[] = []
  const put = (name: string, term?: Term) => {
    const at = parse(name)!
    const key = `${at.season}-${at.year}`
    if (!cells.has(key)) cells.set(key, { key, name, season: at.season, year: at.year, term, attempts: [] })
    return cells.get(key)!
  }
  for (const t of uni.terms) put(t.name, t)
  for (const a of attempts) if (parse(a.term)) put(a.term!).attempts.push(a); else undated.push(a)
  const out = new Map<number, Year>()
  for (const c of [...cells.values()].sort((a, b) => a.year - b.year || ORDER.indexOf(a.season) - ORDER.indexOf(b.season))) {
    const from = startOf(c.season, c.year)
    if (!out.has(from)) out.set(from, { from, columns: [[], [], []] })
    out.get(from)!.columns[column(c.season)].push(c)
  }
  return { years: [...out.values()], undated }
}
export const yearOf = (t: Term) => startOf(t.season, Number(t.name.slice(-4)))

/** What runs in a term, with a full-year course split evenly over its terms. */
export function inTerm(uni: University, plan: Planned[], term: string) {
  const own = plan.flatMap((p) => {
    const span = runs(uni, p)
    const course = uni.courses.find((c) => c.code === p.code)
    return course && span.includes(term) ? [{ planned: p, course, span, continues: p.term !== term, credits: course.credits / span.length }] : []
  })
  return { courses: own, credits: own.reduce((t, x) => t + x.credits, 0) }
}

export const withPlan = (ctx: Context, plan: Planned[]): Context => ({ ...ctx, profile: { ...ctx.profile, plan } })
/** The first new problem a move would cause, in words, or nothing. */
export function problemWith(ctx: Context, code: string, term: string): string | undefined {
  const { plan } = ctx.profile
  const next: Planned = { code, term, sections: [] }
  const had = new Set(planIssues(ctx).map((i) => i.id + i.text))
  const after = plan.some((p) => p.code === code) ? plan.map((p) => (p.code === code ? next : p)) : [...plan, next]
  return planIssues(withPlan(ctx, after)).find((i) => i.tone !== 'info' && !had.has(i.id + i.text))?.text
}

export type Problem = { id: string; code: string; term: string; issues: PlanIssue[]; tone: PlanIssue['tone'] }
/** One entry per course and term, so a course with two issues is one thing to sort out. */
export function problems(ctx: Context): Problem[] {
  const out = new Map<string, Problem>()
  for (const i of planIssues(ctx)) {
    const id = `${i.kind === 'overload' ? i.id : i.code}:${i.term}`
    const p = out.get(id) ?? { id, code: i.code, term: i.term, issues: [], tone: i.tone }
    p.issues.push(i)
    if (i.tone === 'bad' || p.tone === 'info') p.tone = i.tone
    out.set(id, p)
  }
  return [...out.values()]
}
export const serious = (ctx: Context) => problems(ctx).filter((p) => p.tone !== 'info').length

/** A missing prerequisite that can go in an earlier term and settles the issue without causing another. */
export function missingFirst(ctx: Context, issue: PlanIssue): { code: string; term: Term } | undefined {
  const { uni, profile: { plan, attempts } } = ctx
  if (issue.kind !== 'prereq' || issue.tone === 'info' || issue.fix?.moveTo) return
  const had = new Set(planIssues(ctx).map((i) => i.id + i.text))
  for (const code of chain(uni, issue.code).needs) {
    const course = uni.courses.find((c) => c.code === code)
    if (!course || plan.some((p) => p.code === code) || attempts.some((a) => a.code === code)) continue
    for (const term of uni.terms.slice(0, uni.terms.findIndex((t) => t.id === issue.term))) {
      if (offering(uni, course, term) === 'unusual') continue
      const after = planIssues(withPlan(ctx, [...plan, { code, term: term.id, sections: [] }]))
      if (!after.some((i) => i.id === issue.id && i.tone !== 'info') && after.every((i) => i.tone === 'info' || had.has(i.id + i.text))) return { code, term }
    }
  }
}

/** Every requirement each course is used for. Totals that any course adds to are left out. */
export function uses(a: Audit): Map<string, Line[]> {
  const out = new Map<string, Line[]>()
  for (const l of a.lines) if (specific(l)) for (const { course } of l.items) out.set(course.code, [...(out.get(course.code) ?? []), l])
  return out
}
/** Courses that count toward more than one program. The degree's own rules are shared by design. */
export function shared(a: Audit): { code: string; programs: string[] }[] {
  const groups = a.groups.filter((g) => g.kind !== 'degree')
  const codes = [...new Set(groups.flatMap((g) => g.lines.flatMap((l) => l.items.map((i) => i.course.code))))]
  return codes.flatMap((code) => {
    const programs = groups.filter((g) => g.lines.some((l) => l.items.some((i) => i.course.code === code))).map((g) => g.name)
    return programs.length > 1 ? [{ code, programs }] : []
  })
}

export type WhatIf = { program: Program; programs: string[]; /** Names of programs it would take the place of. */ instead: string[]; have: number; need: number; finish: string | null; fits: boolean }
const subject = (p: Program) => p.name.replace(/ (specialist|major|minor|concentration)$/, '')
/** Programs this student could add, or switch to when the degree does not accept the mix, closest to finished first. */
export function whatIf(ctx: Context): WhatIf[] {
  const { uni, profile } = ctx
  const degree = uni.degrees.find((d) => d.id === profile.degree)
  if (!degree) return []
  const mine = uni.programs.filter((p) => profile.programs.includes(p.id))
  const run = (programs: Program[]) => audit(uni, degree, programs, profile.attempts, profile.plan)
  const mix = (programs: Program[]) => run(programs).warnings.find((w) => w.id.startsWith('mix:'))?.id
  // A minor in the subject of your major adds nothing, and a specialist in it takes the major's place.
  const pointless = (p: Program) => p.kind === 'minor' && mine.some((m) => subject(m) === subject(p))
  return uni.programs.filter((p) => p.schools.includes(degree.id) && !mine.includes(p) && !pointless(p)).map((program) => {
    const keep = mine.filter((m) => subject(m) !== subject(program))
    const added = [...keep, program]
    // Keep as many of the student's own programs as the degree accepts, and give up a minor before a major.
    const minorFirst = [...keep].sort((a, b) => Number(b.kind === 'minor') - Number(a.kind === 'minor'))
    const tries = [added, ...minorFirst.map((m) => added.filter((x) => x !== m)), [program]]
    const programs = tries.find((t) => !mix(t)) ?? tries.find((t) => mix(t) !== 'mix:unsupported') ?? [program]
    const after = run(programs)
    const lines = after.groups.find((g) => g.id === program.id)!.lines.filter((l) => l.req.kind === 'credits')
    const need = lines.reduce((t, l) => t + l.need, 0)
    return {
      program, programs: programs.map((p) => p.id), instead: mine.filter((m) => !programs.includes(m)).map((m) => m.name),
      need, have: need - lines.reduce((t, l) => t + left(l), 0), fits: !mix(programs),
      finish: project({ ...ctx, audit: after, profile: { ...profile, programs: programs.map((p) => p.id) } })?.term?.name ?? null,
    }
  }).sort((a, b) => Number(b.fits) - Number(a.fits) || a.instead.length - b.instead.length || (a.need - a.have) - (b.need - b.have) || a.program.name.localeCompare(b.program.name))
}

/** Renames or changes the degree of any plan, active or parked. */
export const editPlan = (id: string, to: { name: string; degree: string | null; programs: string[] }) => (p: Profile): Profile =>
  id === 'active' ? { ...p, ...to } : { ...p, scenarios: p.scenarios.map((s) => (s.id === id ? { ...s, ...to } : s)) }
