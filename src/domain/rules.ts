import type { Attempt, Course, Planned, Rule, University } from './types'

const index = new WeakMap<Course[], Map<string, Course>>()
/** A university has thousands of courses and every rule looks some up, so they are indexed once. */
export const courseOf = (uni: University, code: string): Course | undefined => {
  let map = index.get(uni.courses)
  if (!map) index.set(uni.courses, (map = new Map(uni.courses.map((c) => [c.code, c]))))
  return map.get(code)
}

/** Ordered worst to best, so all-of is the minimum and any-of the maximum. */
export const TRUTHS = ['unmet', 'unknown', 'conditional', 'met'] as const
export type Truth = (typeof TRUTHS)[number]
export type Check = { truth: Truth; text: string; parts?: Check[] }

const rank = (t: Truth) => TRUTHS.indexOf(t)

export function gradeAtLeast(uni: University, grade: string | undefined, min: string): boolean | undefined {
  if (!grade) return undefined
  const value = (g: string) => (uni.letters ? uni.letters.indexOf(g.trim().toUpperCase()) : g.trim() === '' ? NaN : Number(g))
  const [a, b] = [value(grade), value(min)]
  if (Number.isNaN(a) || a < 0 || Number.isNaN(b) || b < 0) return undefined
  return a >= b
}

export const passed = (uni: University, a: Attempt) =>
  // A finished course with no grade is taken as passed; a grade below the pass mark is not.
  a.status === 'done' && gradeAtLeast(uni, a.grade, uni.pass) !== false

/** Is there no credit for both? The later course has to name the earlier one; in the same term either may. `ahead` is above 0 when `a` comes later. */
export const overlap = (a: Course, b: Course, ahead: number) =>
  (ahead >= 0 && !!a.exclusions?.includes(b.code)) || (ahead <= 0 && !!b.exclusions?.includes(a.code))

export type Record_ = { attempts: Attempt[]; complete: boolean; plan: Planned[]; /** Degree id, for courses reserved for some schools. */ degree?: string | null }

export function evaluate(uni: University, rule: Rule, rec: Record_, termId: string): Check {
  if ('manual' in rule) return { truth: 'unknown', text: rule.manual }
  if ('course' in rule) return checkCourse(uni, rule, rec, termId)
  const parts = ('all' in rule ? rule.all : 'any' in rule ? rule.any : rule.of).map((r) => evaluate(uni, r, rec, termId))
  const need = 'all' in rule ? parts.length : 'any' in rule ? 1 : rule.n
  const best = parts.map((p) => p.truth).sort((a, b) => rank(b) - rank(a))
  const truth = need === 0 ? 'met' : (best[need - 1] ?? 'unmet')
  const text = 'all' in rule ? 'All of these' : need === 1 ? 'One of these' : `${need} of these`
  return { truth, text, parts }
}

function checkCourse(uni: University, rule: Extract<Rule, { course: string }>, rec: Record_, termId: string): Check {
  const label = rule.course + (rule.min ? `, at least ${rule.min}` : '')
  const tries = rec.attempts.filter((a) => a.code === rule.course)
  const results = tries.map((a): Check => {
    if (a.status === 'now') return { truth: 'conditional', text: `${label}: in progress` }
    if (!passed(uni, a)) return { truth: 'unmet', text: `${label}: not passed` }
    if (!rule.min) return { truth: 'met', text: `${label}: completed` }
    const ok = gradeAtLeast(uni, a.grade, rule.min)
    if (ok === undefined) return { truth: 'unknown', text: `${label}: add your grade to check` }
    return ok ? { truth: 'met', text: `${label}: you have ${a.grade}` } : { truth: 'unmet', text: `${label}: you have ${a.grade}` }
  })
  const order = (id: string) => uni.terms.findIndex((t) => t.id === id)
  if (rec.plan.some((p) => p.code === rule.course && order(p.term) < order(termId)))
    results.push({ truth: 'conditional', text: `${label}: planned for an earlier term` })
  else if (rule.together && rec.plan.some((p) => p.code === rule.course && p.term === termId))
    results.push({ truth: 'conditional', text: `${label}: planned for the same term` })
  results.sort((a, b) => rank(b.truth) - rank(a.truth))
  return results[0] ?? (rule.together
    ? { truth: 'unknown', text: `${label}: take it before or in the same term` }
    : rec.complete
    ? { truth: 'unmet', text: `${label}: not in your history` }
    : { truth: 'unknown', text: `${label}: not in the history you added` })
}

export type Eligibility = {
  status: 'eligible' | 'conditional' | 'unknown' | 'blocked' | 'taken'
  label: string
  check?: Check
  notes: string[]
}

export const UNREAD = 'Prerequisites not verified'
export const ELSEWHERE = 'Another school'
export function eligibility(uni: University, course: Course, rec: Record_, termId: string): Eligibility {
  const own = rec.attempts.filter((a) => a.code === course.code)
  const notes: string[] = []
  // A course you have keeps its prerequisites. Leaving them out here once made it read "No prerequisites".
  const check = course.prereq && evaluate(uni, course.prereq, rec, termId)
  if (own.some((a) => passed(uni, a))) return { status: 'taken', label: 'Completed', check, notes }
  if (own.some((a) => a.status === 'now')) return { status: 'taken', label: 'In progress', check, notes }
  if (course.graduate) return { status: 'blocked', label: 'Graduate course', check, notes: ['This is a graduate course. Pathway plans undergraduate degrees, so it is listed for its times only. Ask the school if you may take it.'] }
  const order = (id: string) => uni.terms.findIndex((t) => t.id === id)
  const have = new Map([...rec.plan.map((p): [string, number] => [p.code, order(termId) - order(p.term)]), ...rec.attempts.filter((a) => a.status === 'now' || passed(uni, a)).map((a): [string, number] => [a.code, 1])])
  const clash = [...have].flatMap(([x, ahead]) => {
    const other = courseOf(uni, x)
    return course.exclusions?.includes(x) && ahead > 0 || (other && overlap(course, other, ahead)) ? [x] : []
  })
  if (clash.length) {
    notes.push(`You can't get credit for this and ${clash.join(', ')}.`)
    return { status: 'blocked', label: 'Overlaps a course you have', check, notes }
  }
  if (course.firstYear) {
    notes.push('Only first-year students can take this course.')
    const earned = rec.attempts.reduce((t, a) => t + (passed(uni, a) ? courseOf(uni, a.code)?.credits ?? 0 : 0), 0)
    if (uni.secondYearAt && earned >= uni.secondYearAt) return { status: 'blocked', label: 'First-year students only', check, notes }
  }
  const truth = check?.truth ?? (course.noPrereq ? 'met' : 'unknown')
  // Pathway knows nothing about what one school gives credit for at another, unless it has checked the rules of both.
  const taught = uni.degrees.find((d) => d.id === course.school)
  const elsewhere = taught?.listed && taught.id !== rec.degree
  if (elsewhere) notes.push(`Taught by ${taught.school}. Ask your own school if you can take it and if it counts toward your degree.`)
  if (!course.credits) notes.push('It adds no credits to your total here, because they vary, are not published or there are none.')
  const outside = course.reserved && !(rec.degree && course.reserved.schools.includes(rec.degree))
  if (outside) notes.push(course.reserved!.text)
  if (course.permission) notes.push(course.permission)
  if (course.restriction) notes.push(`Who can register: ${course.restriction}`)
  // Without a degree nobody knows if the restriction applies, so only the note shows.
  if (outside && rec.degree && truth !== 'unmet') return { status: 'conditional', label: 'Restricted for your school', check, notes }
  if (course.permission && truth !== 'unmet') return { status: 'conditional', label: 'Needs permission', check, notes }
  if (elsewhere && truth !== 'unmet') return { status: 'conditional', label: ELSEWHERE, check, notes }
  if (truth === 'unmet') return { status: 'blocked', label: 'Prerequisite missing', check, notes }
  if (truth === 'unknown') return { status: 'unknown', label: check ? 'Check prerequisites' : UNREAD, check, notes }
  if (course.restriction) return { status: 'conditional', label: 'Check who can register', check, notes }
  if (truth === 'conditional') return { status: 'conditional', label: 'Met if you pass', check, notes }
  return { status: 'eligible', label: check ? 'Prerequisites met' : 'No prerequisites listed', check, notes }
}
