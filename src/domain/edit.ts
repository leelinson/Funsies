import type { Context } from './context'
import { check, clashes, components, explain, linked, sets, siblings } from './timetable'
import type { Planned, Profile, Scenario, Section, University } from './types'

/** Every change to a plan goes through here, so each screen changes the same thing in the same way. */
type Edit = (p: Profile) => Profile
const id = () => Math.random().toString(36).slice(2, 9)

/** Adds or replaces a course. A course is planned once, so this also moves it between terms. */
export const planCourse = (code: string, term: string, sections: string[] = []): Edit => (p) => {
  const next: Planned = { code, term, sections }
  // Planning a course in a term means the student is not away then.
  return { ...p, away: p.away.filter((t) => t !== term), plan: p.plan.some((x) => x.code === code) ? p.plan.map((x) => (x.code === code ? next : x)) : [...p.plan, next] }
}
/** Sections belong to one term, so moving drops them. */
export const moveCourse = (code: string, term: string): Edit => (p) =>
  p.plan.some((x) => x.code === code && x.term === term) ? p : planCourse(code, term)(p)
export const dropCourse = (code: string): Edit => (p) => ({ ...p, plan: p.plan.filter((x) => x.code !== code) })
export const setSections = (code: string, sections: string[]): Edit => (p) => ({
  ...p, plan: p.plan.map((x) => (x.code === code ? { ...x, sections } : x)),
})
/** Picks one section, replacing its component and dropping any linked section that can't go with it. */
export const swapSection = (uni: University, code: string, to: string): Edit => (p) => {
  const pick = uni.sections.find((s) => s.id === to)
  if (!pick) return p
  const all = siblings(uni, code, pick.term)
  const keep = (id: string) => all.some((s) => s.id === id && s.comp !== pick.comp && linked(s, pick, all))
  return { ...p, plan: p.plan.map((x) => (x.code === code ? { ...x, sections: [...x.sections.filter(keep), to] } : x)) }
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
  // Some sources never say whether seats are left, so anything not known to be full is worth offering.
  const set = missing.length ? fill((x) => x.status === 'open' && check(ctx, x).ok) ?? fill((x) => x.status !== 'full' && !clashes(check(ctx, x))) : undefined
  const extra = (set ?? []).filter((x) => missing.includes(x.comp))
  const who = uni.instructors.find((i) => i.id === s.instructor)
  const fit = check(ctx, s)
  return {
    edit: (p) => extra.reduce((q, x) => swapSection(uni, s.course, x.id)(q), pick(p)),
    say: `${s.course} ${[s, ...extra].map((x) => x.code).join(' and ')} chosen${who ? ` with ${who.name}` : ''}${fit.ok ? '' : `. ${explain(uni, fit)}`}${missing.length && !set ? `. Still needs ${missing.join(' and ')}` : ''}`,
  }
}

/** Sections for a course the student is only looking at: `s` and what it must be taken with. The plan stays as it is until they add them. */
export function consider(ctx: Context, s: Section, now: string[] = []): string[] {
  const profile = planCourse(s.course, s.term, now)(ctx.profile)
  return choose({ ...ctx, profile }, s).edit(profile).plan.find((p) => p.code === s.course)!.sections
}

/** Adds class times the student brought, replacing earlier ones for the same courses, and chooses every part that has a single section. */
export const bringTimes = (uni: University, term: string, list: Section[]): Edit => (p) => {
  const codes = [...new Set(list.map((s) => s.course))]
  const next: Profile = { ...p, own: [...(p.own ?? []).filter((s) => s.term !== term || !codes.includes(s.course)), ...list] }
  return codes.reduce((q, code) => planCourse(code, term, list.filter((s) => s.course === code && list.filter((x) => x.course === code && x.comp === s.comp).length === 1).map((s) => s.id))(q), next)
}

export const toggleLock = (code: string): Edit => (p) => ({ ...p, plan: p.plan.map((x) => (x.code === code ? { ...x, locked: !x.locked } : x)) })
export const toggleSaved = (code: string): Edit => (p) => ({
  ...p, saved: p.saved.includes(code) ? p.saved.filter((c) => c !== code) : [...p.saved, code],
})
/** Applies a whole timetable to one term's courses. */
export const applySections = (term: string, ids: string[], uni: University): Edit => (p) => ({
  ...p,
  plan: p.plan.map((x) => (x.term === term ? { ...x, sections: ids.filter((i) => uni.sections.some((s) => s.id === i && s.course === x.code)) } : x)),
})

const park = (p: Profile, sid = id()): Scenario => ({ id: sid, name: p.name, degree: p.degree, programs: p.programs, plan: p.plan, away: p.away })
/** Keeps the current plan as it is and continues in a copy. */
export const cloneScenario = (name: string): Edit => (p) => ({ ...p, scenarios: [...p.scenarios, park(p)], name })
export const switchScenario = (sid: string): Edit => (p) => {
  const to = p.scenarios.find((s) => s.id === sid)
  if (!to) return p
  // The plan being left takes the slot of the one being opened, so the order on screen stays put.
  return { ...p, name: to.name, degree: to.degree, programs: to.programs, plan: to.plan, away: to.away, scenarios: p.scenarios.map((s) => (s.id === sid ? park(p, sid) : s)) }
}
/** Marks an empty term as time away, or takes the mark off. */
export const toggleAway = (term: string): Edit => (p) => ({ ...p, away: p.away.includes(term) ? p.away.filter((t) => t !== term) : [...p.away, term] })
/** Renames or changes the degree of any plan, active or parked. */
export const editPlan = (id: string, to: { name: string; degree: string | null; programs: string[] }) => (p: Profile): Profile =>
  id === 'active' ? { ...p, ...to } : { ...p, scenarios: p.scenarios.map((s) => (s.id === id ? { ...s, ...to } : s)) }
export const deleteScenario = (sid: string): Edit => (p) => ({ ...p, scenarios: p.scenarios.filter((s) => s.id !== sid) })

export const saveVariation = (name: string): Edit => (p) => ({
  ...p, variations: [...p.variations, { id: id(), name, term: p.term, plan: p.plan.filter((x) => x.term === p.term) }],
})
/** Replaces the term's courses with the saved ones. A course saved here but planned elsewhere moves back. */
export const applyVariation = (vid: string): Edit => (p) => {
  const v = p.variations.find((x) => x.id === vid)
  if (!v) return p
  const codes = v.plan.map((x) => x.code)
  return { ...p, term: v.term, plan: [...p.plan.filter((x) => x.term !== v.term && !codes.includes(x.code)), ...v.plan] }
}
export const deleteVariation = (vid: string): Edit => (p) => ({ ...p, variations: p.variations.filter((v) => v.id !== vid) })
