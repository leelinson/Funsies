import { useMemo, useState } from 'react'
import { effect } from '../domain/audit'
import type { Context } from '../domain/context'
import { planCourse } from '../domain/edit'
import { check, clashes, running, sets } from '../domain/timetable'
import type { Profile, Section, University, UniversityId } from '../domain/types'
import { auditOf, sampleProfile } from './store'

/** Where the preview starts: a sample student with three lectures picked and one decision left. */
const OPENING: Record<UniversityId, { /** Lecture ids, or course codes where there are no sections. */ plan: string[]; req: string; course: string }> = {
  uoft: { plan: ['ECO358H1-w27-LEC5101', 'LIN200H1-w27-LEC5101', 'PSY230H1-w27-LEC0101'], req: 'uoft-economics:electives', course: 'ECO375H1' },
  nyu: { plan: ['ECON-UA 10', 'CORE-UA 500'], req: 'nyu-psychology-minor:core-b', course: 'PSYCH-UA 32' },
  purdue: { plan: ['CS-30700-s27-LE1', 'PHIL-11000-s27-001'], req: 'purdue-computer-science:linear', course: 'MA 35100' },
}

const contextOf = (uni: University, profile: Profile): Context => ({ uni, profile, term: uni.terms[0], audit: auditOf(uni, profile) })

/** Every section needed to take one course, built around a chosen section and avoiding the rest of the week when it can. */
export function fullSet(ctx: Context, around: Section): Section[] {
  const { uni, profile, term } = ctx
  const rest = running(uni, profile, term.id, around.course)
  const having = (ok: (s: Section) => boolean) => {
    for (const set of sets(uni, around.course, term.id, (s) => s.comp !== around.comp || s.id === around.id)) if (set.every(ok)) return set
  }
  const mine = profile.plan.find((p) => p.code === around.course)?.sections ?? []
  // Keep the tutorial or lab already chosen when it still goes with the new section.
  return having((s) => s.id === around.id || mine.includes(s.id)) ?? having((s) => s.status === 'open' && check(ctx, s, rest).ok) ?? having((s) => !clashes(check(ctx, s, rest))) ?? having(() => true) ?? [around]
}

const opening = (uni: University): Profile =>
  OPENING[uni.id].plan.reduce((p, id) => {
    const lecture = uni.sections.find((s) => s.id === id)
    if (!lecture) return planCourse(id, uni.terms[0].id)(p)
    return planCourse(lecture.course, lecture.term, fullSet(contextOf(uni, p), lecture).map((s) => s.id))(p)
  }, sampleProfile(uni))

export type Demo = ReturnType<typeof useDemo>
/**
 * One sample student shared by every demonstration on the landing page. It is separate from the visitor's own plan,
 * which nothing here changes, until they choose to open it.
 */
export function useDemo(uni: University) {
  const [plans, setPlans] = useState<Partial<Record<UniversityId, Profile>>>({})
  const [said, setSaid] = useState<Partial<Record<UniversityId, string>>>({})
  const first = useMemo(() => opening(uni), [uni])
  const profile = plans[uni.id] ?? first
  const ctx = useMemo(() => contextOf(uni, profile), [uni, profile])
  /** The same student before planning anything, so lists stay put while the plan changes. */
  const base = useMemo(() => contextOf(uni, sampleProfile(uni)), [uni])
  const say = (text: string) => setSaid((s) => ({ ...s, [uni.id]: text }))
  return {
    uni, ctx, base, profile, term: ctx.term, start: OPENING[uni.id], changed: profile !== first, said: said[uni.id] ?? '',
    edit: (fn: (p: Profile) => Profile, what: string) => {
      const next = fn(profile)
      setPlans((p) => ({ ...p, [uni.id]: next }))
      say([what, effect(ctx.audit, auditOf(uni, next))].filter(Boolean).join('. ').replace(/\.\./g, '.'))
    },
    reset: () => { setPlans((p) => ({ ...p, [uni.id]: undefined })); say('') },
  }
}
