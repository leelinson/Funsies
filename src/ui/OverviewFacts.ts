import { listed, specific, type Audit, type Line } from '../domain/audit'
import type { Context } from '../domain/context'
import { dropCourse, moveCourse, setSections } from '../domain/edit'
import { carried, planIssues, runs, type PlanIssue, type Projection } from '../domain/roadmap'
import { courseOf } from '../domain/rules'
import { check, clashes, components, explain, running, swaps } from '../domain/timetable'
import type { Planned, Profile, Section, Term } from '../domain/types'
import type { Route } from './store'

export type Step = { /** Null for whatever does not fit in the listed terms. */ term: Term | null; planned: number; open: number }

/** The terms between now and the estimated finish, each with what is planned and what is still open at the student's pace. */
export function pathOf({ uni, profile }: Context, projection: Projection): Step[] {
  const loads = profile.plan.map((p) => ({ terms: runs(uni, p), credits: courseOf(uni, p.code)?.credits ?? 0 }))
  let left = projection.remaining
  const steps = uni.terms.flatMap((term): Step[] => {
    const planned = loads.reduce((t, l) => t + (l.terms.includes(term.id) ? l.credits / l.terms.length : 0), 0)
    const optional = term.season === 'summer' || term.season === 'january' || profile.away.includes(term.id)
    const busy = planned + carried(uni, profile.attempts, term.id).reduce((t, c) => t + c.credits, 0)
    const open = optional ? 0 : Math.min(left, Math.max(0, profile.pace - busy))
    left -= open
    return planned || open ? [{ term, planned, open }] : []
  })
  return left > 0 ? [...steps, { term: null, planned: 0, open: left }] : steps
}

/** The credit total of the whole degree, which every screen already shows on top. */
export const whole = (l: Line) => l.req.kind === 'credits' && !Object.keys(l.req.match).length

/** Unfinished requirements, most binding first: named courses, department choices, areas, then totals most courses add to. */
export function needs(audit: Audit): Line[] {
  const rank = (l: Line) => (!specific(l) ? 3 : l.req.kind !== 'credits' ? 2 : l.req.match.codes ? 0 : 1)
  return audit.lines.filter((l) => l.status === 'outstanding' && !whole(l)).sort((a, b) => rank(a) - rank(b))
}

export type Issue = {
  id: string
  tone: PlanIssue['tone']
  text: string
  /** Set when the whole reason is long, and names the course that explains it. */
  why?: string
  /** Changes the plan in one step, or opens the place to decide. */
  fix: { label: string; edit: (p: Profile) => Profile; say: string } | { label: string; to: Route; /** Term to plan first. */ term?: string }
}

const WORDS: Record<string, string> = { LEC: 'lecture', TUT: 'tutorial', PRA: 'practical', RCT: 'recitation', LAB: 'lab' }
const TONES = ['bad', 'warn', 'info']

function sectionIssues(ctx: Context): Issue[] {
  const { uni, profile } = ctx
  const seen = new Set<string>()
  const clear = (s: Section) => {
    const fit = check(ctx, s)
    return !clashes(fit) && !fit.tight.length && s.status !== 'full' && s.meetings !== 'tba'
  }
  /** Swaps one of these courses to sections without any problem, leaving locked ones alone. */
  const swap = (codes: string[], term: string): Issue['fix'] => {
    for (const code of codes) {
      const p = profile.plan.find((x) => x.code === code)
      const to = p && !p.locked && swaps(ctx, code).find((o) => o.sections.every(clear))
      if (!to) continue
      const fresh = listed(to.sections.filter((s) => !p.sections.includes(s.id)).map((s) => s.code))
      return { label: `Switch ${code} to ${fresh}`, edit: setSections(code, to.sections.map((s) => s.id)), say: `${code} switched to ${fresh}` }
    }
    return { label: 'Open timetable', to: { view: 'timetable' }, term }
  }
  const forCourse = (p: Planned): Issue[] => {
    const comps = components(uni, p.code, p.term)
    if (!comps.length) return []
    const picked = uni.sections.filter((s) => p.sections.includes(s.id))
    const missing = comps.filter((c) => !picked.some((s) => s.comp === c))
    const out: Issue[] = []
    if (missing.length) {
      const id = `times:${p.code}`
      const words = listed(missing.map((c) => WORDS[c] ?? c))
      out.push(running(uni, profile, p.term, p.code).length + profile.blocks.length && !swaps(ctx, p.code).length
        ? { id, tone: 'bad', text: `No ${words} for ${p.code} fits the rest of your timetable.`, fix: { label: 'Open timetable', to: { view: 'timetable' }, term: p.term } }
        : { id, tone: 'info', text: `${p.code} still needs a ${words}.`, fix: { label: `Choose ${p.code} times`, to: { view: 'overview', course: p.code }, term: p.term } })
    }
    for (const s of picked) {
      const name = `${p.code} ${s.code}`
      if (s.status === 'cancelled') { out.push({ id: `cancelled:${s.id}`, tone: 'bad', text: `${name} is cancelled.`, fix: swap([p.code], p.term) }); continue }
      const fit = check(ctx, s)
      const others = clashes(fit) ? fit.overlaps.map((o) => o.course) : fit.tight.flatMap((t) => [t.from.course, t.to.course])
      if (clashes(fit) || fit.tight.length) {
        // Both courses report the same problem, so the first one speaks for the pair.
        const id = `${clashes(fit) ? 'clash' : 'walk'}:${[...new Set([p.code, ...others])].sort()}${fit.block?.id ?? ''}`
        const why = explain(uni, fit)
        if (!seen.has(id)) out.push({
          id, tone: clashes(fit) ? 'bad' : 'warn', text: clashes(fit) ? `${name} o${why.slice(1)}.` : `${why} for ${name}.`, fix: swap([...new Set([p.code, ...others])], p.term),
        })
        seen.add(id)
      } else if (s.status === 'full') out.push({ id: `full:${s.id}`, tone: 'warn', text: `${name} is full.`, fix: swap([p.code], p.term) })
    }
    return out
  }
  return profile.plan.flatMap(forCourse)
}

/** Everything worth acting on, worst first, each with one next step. */
export function issuesOf(ctx: Context): Issue[] {
  const { audit } = ctx
  const plan = planIssues(ctx).map(({ id, tone, text, code, fix }): Issue => ({
    id, tone, ...(text.length > 150 ? { text: `${text.split('. ')[0]}.`, why: code } : { text }),
    fix: fix?.moveTo ? { label: fix.label, edit: moveCourse(code, fix.moveTo), say: `${code} moved to ${ctx.uni.terms.find((t) => t.id === fix.moveTo)!.name}` }
      : fix?.remove ? { label: fix.label, edit: dropCourse(code), say: `${code} removed from your plan` }
      : { label: `Review ${code}`, to: { view: 'overview', course: code } },
  }))
  const rules = (audit?.warnings ?? []).map(({ id, text }): Issue => ({
    id, tone: 'warn', text, fix: id.startsWith('mix') ? { label: 'Edit your programs', to: { view: 'setup' } } : { label: 'See what counts', to: { view: 'degree' } },
  }))
  return [...sectionIssues(ctx), ...plan, ...rules].sort((a, b) => TONES.indexOf(a.tone) - TONES.indexOf(b.tone))
}
