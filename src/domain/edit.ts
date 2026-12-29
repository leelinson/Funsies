import { linked } from './timetable'
import type { Planned, Profile, Scenario, University } from './types'

/** Every change to a plan goes through here, so each screen changes the same thing in the same way. */
type Edit = (p: Profile) => Profile
const id = () => Math.random().toString(36).slice(2, 9)

/** Adds or replaces a course. A course is planned once, so this also moves it between terms. */
export const planCourse = (code: string, term: string, sections: string[] = []): Edit => (p) => {
  const next: Planned = { code, term, sections }
  return { ...p, plan: p.plan.some((x) => x.code === code) ? p.plan.map((x) => (x.code === code ? next : x)) : [...p.plan, next] }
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
  const siblings = uni.sections.filter((s) => s.course === code && s.term === pick.term)
  const keep = (id: string) => siblings.some((s) => s.id === id && s.comp !== pick.comp && linked(s, pick, siblings))
  return { ...p, plan: p.plan.map((x) => (x.code === code ? { ...x, sections: [...x.sections.filter(keep), to] } : x)) }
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

const park = (p: Profile, sid = id()): Scenario => ({ id: sid, name: p.name, degree: p.degree, programs: p.programs, plan: p.plan })
/** Keeps the current plan as it is and continues in a copy. */
export const cloneScenario = (name: string): Edit => (p) => ({ ...p, scenarios: [...p.scenarios, park(p)], name })
export const switchScenario = (sid: string): Edit => (p) => {
  const to = p.scenarios.find((s) => s.id === sid)
  if (!to) return p
  // The plan being left takes the slot of the one being opened, so the order on screen stays put.
  return { ...p, name: to.name, degree: to.degree, programs: to.programs, plan: to.plan, scenarios: p.scenarios.map((s) => (s.id === sid ? park(p, sid) : s)) }
}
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
