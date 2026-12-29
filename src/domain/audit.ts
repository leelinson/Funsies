import { courseOf, overlap, passed } from './rules'
import type { Attempt, Course, Degree, Match, Planned, Program, ProgramKind, Requirement, University } from './types'

export type Stage = 'done' | 'now' | 'planned'
export type Item = { course: Course; stage: Stage }
export type Status = 'completed' | 'in progress' | 'planned' | 'outstanding' | 'needs verification'
export type Line = {
  /** `${group id}:${requirement id}` */
  key: string
  /** Name of the program or degree. */
  group: string
  req: Requirement
  status: Status
  need: number
  done: number
  now: number
  planned: number
  unit: string
  items: Item[]
  /** Per-category detail for spread requirements. */
  groups?: { name: string; done: number; all: number; each: number }[]
}
export type Group = { id: string; name: string; kind: ProgramKind | 'degree'; lines: Line[] }
export type Audit = {
  /** The degree comes first. */
  groups: Group[]
  lines: Line[]
  earned: number
  now: number
  planned: number
  /** Credits the degree needs, or 0 when it sets no total. */
  total: number
  ignored: { code: string; why: string }[]
  warnings: { id: string; text: string }[]
}

export const matches = (m: Match, c: Course) =>
  !c.graduate && (!m.codes || m.codes.includes(c.code)) && (!m.dept || m.dept === c.dept) && (!m.minLevel || c.level >= m.minLevel) && (!m.school || m.school === c.school)

export const amount = (uni: University, n: number) => `${n.toFixed(uni.creditStep === '0.5' || n % 1 ? 1 : 0)} ${n === 1 ? 'credit' : 'credits'}`
export const listed = (words: string[], join = 'and') =>
  words.length < 3 ? words.join(` ${join} `) : `${words.slice(0, -1).join(', ')} ${join} ${words[words.length - 1]}`

const sum = (items: Item[], stage?: Stage) =>
  items.reduce((t, i) => t + (!stage || i.stage === stage ? i.course.credits : 0), 0)

/** Turns raw history and plan into courses that can earn credit, with a reason for each one left out. */
export function countable(uni: University, attempts: Attempt[], plan: Planned[]) {
  const items: Item[] = []
  const ignored: Audit['ignored'] = []
  // One reason per course is enough, however many times it was attempted.
  const skip = (code: string, why: string) => { if (!ignored.some((i) => i.code === code)) ignored.push({ code, why }) }
  const twice = 'Already counted. Credit counts once.'
  const when = new Map<string, number>()
  /** `at` puts courses in order of time, as far as it is known. */
  const add = (code: string, stage: Stage, at: number) => {
    const course = courseOf(uni, code)
    if (!course) return skip(code, 'Not among the courses Pathway has, so its credits are not counted.')
    if (course.graduate) return skip(code, 'A graduate course, so it is not counted toward an undergraduate degree.')
    if (items.some((i) => i.course.code === code)) return skip(code, twice)
    // Two finished courses in unknown order only overlap for certain when each names the other.
    const clash = items.find((i) => (at || when.get(i.course.code) ? overlap(course, i.course, at - when.get(i.course.code)!) : overlap(course, i.course, 1) && overlap(i.course, course, 1)))
    if (clash) return skip(code, `Overlaps ${clash.course.code}, so it earns no extra credit.`)
    items.push({ course, stage })
    when.set(code, at)
  }
  for (const a of attempts) if (passed(uni, a)) add(a.code, 'done', 0)
  for (const a of attempts.filter((a) => a.status === 'now')) add(a.code, 'now', 1)
  for (const p of plan) add(p.code, 'planned', 2 + uni.terms.findIndex((t) => t.id === p.term))
  for (const a of attempts)
    if (a.status === 'done' && !passed(uni, a)) skip(a.code, items.some((i) => i.course.code === a.code) ? twice : 'Below the pass mark.')
  return { items, ignored }
}

// Earned credit first, then everything planned, then in progress ahead of planned.
const WEIGHT: Record<Stage, number> = { done: 1_001_000, now: 1_001, planned: 1_000 }

/**
 * Assigns each course to at most one non-shared requirement. Searches all assignments (memoised),
 * so a greedy order can't cause a false shortfall.
 */
export function allocate(items: Item[], reqs: Extract<Requirement, { kind: 'credits' }>[]): Map<string, Item[]> {
  // Stage order means one running total per requirement is the whole state.
  const queue = (['done', 'now', 'planned'] as const)
    .flatMap((stage) => items.filter((i) => i.stage === stage))
    .map((item) => ({ item, options: reqs.flatMap((r, n) => (matches(r.match, item.course) ? [n] : [])) }))
    .filter((q) => q.options.length)
  const memo = new Map<string, { score: number; pick: number }>()
  const fill = (filled: number[], n: number, credits: number) =>
    filled.map((v, i) => (i === n ? Math.min(reqs[n].need, v + credits) : v))
  /** The most the rest could add if every course fitted anywhere. */
  const ceiling = (at: number, filled: number[]) => {
    let [room, total] = [reqs.reduce((t, r, i) => t + r.need - filled[i], 0), 0]
    for (const { item } of queue.slice(at)) {
      const used = Math.min(room, item.course.credits)
      total += used * WEIGHT[item.stage]
      room -= used
    }
    return total
  }
  const go = (at: number, filled: number[]): { score: number; pick: number } => {
    if (at === queue.length) return { score: 0, pick: -1 }
    const key = `${at}|${filled}`
    const hit = memo.get(key)
    if (hit) return hit
    const { item, options } = queue[at]
    // Using a course never hurts, so skip it only when everything it fits is full.
    const open = options.filter((n) => filled[n] < reqs[n].need)
    let best = { score: -1, pick: -1 }
    if (!open.length) best.score = go(at + 1, filled).score
    const top = ceiling(at, filled)
    for (const n of open) {
      const added = Math.min(reqs[n].need - filled[n], item.course.credits)
      const score = added * WEIGHT[item.stage] + go(at + 1, fill(filled, n, item.course.credits)).score
      if (score > best.score) best = { score, pick: n }
      if (score >= top) break
    }
    memo.set(key, best)
    return best
  }
  const out = new Map(reqs.map((r) => [r.id, [] as Item[]]))
  let filled = reqs.map(() => 0)
  queue.forEach(({ item }, at) => {
    const { pick } = go(at, filled)
    if (pick < 0) return
    out.get(reqs[pick].id)!.push(item)
    filled = fill(filled, pick, item.course.credits)
  })
  return out
}

/** Courses are exclusive between the non-shared requirements of one group, and may count toward several groups. */
export function audit(uni: University, degree: Degree, programs: Program[], attempts: Attempt[], plan: Planned[]): Audit {
  const { items, ignored } = countable(uni, attempts, plan)
  const groups = [{ ...degree, kind: 'degree' as const }, ...programs].map(({ id, name, kind, requirements }): Group =>
    ({ id, name, kind, lines: linesOf(id, name, requirements, items) }))
  const whole = degree.requirements.flatMap((r) => (r.kind === 'credits' && r.shared && !Object.keys(r.match).length ? [r.need] : []))
  return {
    groups, ignored, lines: groups.flatMap((g) => g.lines), total: Math.max(0, ...whole),
    earned: sum(items, 'done'), now: sum(items, 'now'), planned: sum(items, 'planned'),
    warnings: [...mix(degree, programs), ...sharing(degree, groups.slice(1)), ...ceilings(uni, degree, items)],
  }
}

function linesOf(id: string, group: string, requirements: Requirement[], items: Item[]): Line[] {
  const allocation = allocate(items, requirements.filter((r) => r.kind === 'credits').filter((r) => !r.shared))
  return requirements.map((req): Line => {
    const base = { key: `${id}:${req.id}`, group, req }
    if (req.kind === 'manual')
      return { ...base, status: 'needs verification', need: 0, done: 0, now: 0, planned: 0, unit: '', items: [] }
    if (req.kind === 'spread') return { ...base, ...spreadLine(req, items) }
    const own = allocation.get(req.id) ?? items.filter((i) => matches(req.match, i.course))
    const [done, now, planned] = [sum(own, 'done'), sum(own, 'now'), sum(own, 'planned')]
    return { ...base, need: req.need, done, now, planned, unit: 'credits', items: own, status: statusOf(req.need, done, now, planned) }
  })
}

const KINDS: ProgramKind[] = ['specialist', 'major', 'minor', 'concentration']
const counted = (n: number, kind: string, more = '') => `${n} ${more}${kind}${n === 1 ? '' : 's'}`

export function mix({ combinations }: Degree, programs: Program[]): Audit['warnings'] {
  if (programs.some((p) => p.kind === 'dual')) return []
  const have = (k: ProgramKind) => programs.filter((p) => p.kind === k).length
  if (!combinations.length || combinations.some((c) => KINDS.every((k) => have(k) === (c.kinds[k] ?? 0)))) return []
  const within = combinations.filter((c) => KINDS.every((k) => have(k) <= (c.kinds[k] ?? 0)))
  if (within.length) {
    const missing = within.map((c) => KINDS.flatMap((k) => {
      const n = (c.kinds[k] ?? 0) - have(k)
      return n ? [counted(n, k, have(k) ? 'more ' : '')] : []
    }).join(' and '))
    return [{ id: 'mix:short', text: `Your programs do not make up a full degree yet. Still needed: ${[...new Set(missing)].join(', or ')}.` }]
  }
  const own = KINDS.flatMap((k) => (have(k) ? [counted(have(k), k)] : []))
  return [{ id: 'mix:unsupported', text: `This degree does not accept the mix you picked (${listed(own)}). Accepted: ${combinations.map((c) => c.label).join('; ')}.` }]
}

function sharing({ shareLimit }: Degree, groups: Group[]): Audit['warnings'] {
  if (!shareLimit) return []
  const used = groups.flatMap((g) => [...new Set(g.lines.filter((l) => l.req.kind !== 'credits' || !l.req.shared).flatMap((l) => l.items.map((i) => i.course.code)))])
  const both = [...new Set(used.filter((c, i) => used.indexOf(c) !== i))]
  if (both.length <= shareLimit.courses) return []
  return [{ id: 'share', text: `${both.length} courses count toward more than one program (${listed(both)}), and the limit is ${shareLimit.courses}. ${shareLimit.text}` }]
}

function ceilings(uni: University, degree: Degree, items: Item[]): Audit['warnings'] {
  return degree.limits.flatMap((l) => {
    const own = items.filter((i) => (!l.match || matches(l.match, i.course)) && (!l.outside || i.course.school !== degree.id))
    const pools = l.perDept ? [...new Set(own.map((i) => i.course.dept))].map((d) => ({ id: `limit:${l.id}:${d}`, name: `${l.label}, ${d}`, own: own.filter((i) => i.course.dept === d) }))
      : [{ id: `limit:${l.id}`, name: l.label, own }]
    return pools.filter((p) => sum(p.own) > l.max).map((p) => ({
      id: p.id, text: `${p.name}: you have ${amount(uni, sum(p.own))} and the most that can count is ${amount(uni, l.max)}. ${l.text}`,
    }))
  })
}

const statusOf = (need: number, done: number, now: number, planned: number): Status =>
  done >= need ? 'completed' : done + now >= need ? 'in progress' : done + now + planned >= need ? 'planned' : 'outstanding'

function spreadLine(req: Extract<Requirement, { kind: 'spread' }>, items: Item[]): Omit<Line, 'key' | 'group'> {
  const own = items.filter((i) => i.course.group && req.groups.includes(i.course.group))
  const filled = (stages: Stage[]) => {
    const per = req.groups.map((g) => sum(own.filter((i) => i.course.group === g && stages.includes(i.stage))))
    const full = per.filter((v) => v >= req.each).length
    // The alternative pattern: fewer full categories plus some at half.
    const half = per.filter((v) => v >= req.each / 2).length
    const altMet = req.alt && full >= req.alt.full && half >= req.alt.full + req.alt.half
    return altMet ? req.count : Math.min(req.count, full)
  }
  const [a, b, c] = [filled(['done']), filled(['done', 'now']), filled(['done', 'now', 'planned'])]
  return {
    req, items: own, need: req.count, done: a, now: b - a, planned: c - b, unit: 'areas',
    status: statusOf(req.count, a, b - a, c - b),
    groups: req.groups.map((name) => {
      const inGroup = own.filter((i) => i.course.group === name)
      return { name, each: req.each, done: sum(inGroup, 'done'), all: sum(inGroup) }
    }),
  }
}

/** Would this course move an unfinished requirement forward? */
export function helps(line: Line, course: Course): boolean {
  if (line.status !== 'outstanding' || line.items.some((i) => i.course.code === course.code)) return false
  if (line.req.kind === 'credits') return matches(line.req.match, course)
  return !!line.groups?.some((g) => g.name === course.group && g.all < g.each)
}

/** False for totals that almost any course adds to, such as total or upper-level credits. */
export const specific = ({ req }: Line) => req.kind !== 'credits' || !!(req.match.codes || req.match.dept || req.match.school)

const have = (l: Line) => l.done + l.now + l.planned
export const left = (l: Line) => Math.max(0, l.need - have(l))

/** Named courses first because later ones build on them, then department choices, then breadth. Ties keep the listed order. */
export function mostUrgent(audit: Audit): Line | undefined {
  const rank = ({ req }: Line) => (req.kind !== 'credits' ? 2 : req.match.codes ? 0 : 1)
  return audit.lines.filter((l) => l.status === 'outstanding' && specific(l)).sort((a, b) => rank(a) - rank(b))[0]
}

const REACHED: Status[] = ['outstanding', 'planned', 'in progress', 'completed']
const SAY: Record<Status, string> = {
  outstanding: '', planned: 'fully planned', 'in progress': 'covered by courses in progress', completed: 'complete', 'needs verification': '',
}

/** Puts the requirements that say most about a course first: its own, then shared ones, then totals. */
export const breadth = (l: Line) => (!specific(l) ? 2 : Number(l.req.kind === 'credits' && !!l.req.shared))

/** What a change did to the degree, in at most two short sentences. Empty when nothing changed. */
export function effect(before: Audit | null, after: Audit | null): string {
  const [was, is] = [before?.groups ?? [], after?.groups ?? []]
  const only = (a: Group[], b: Group[]) => listed(a.filter((g) => !b.some((x) => x.id === g.id)).map((g) => g.name))
  const [added, removed] = [only(is, was), only(was, is)]
  if (added || removed)
    return [added && `Your plan is now checked against ${added}.`, removed && `${added ? 'It' : 'Your plan'} is no longer checked against ${removed}.`].filter(Boolean).join(' ')
  if (!before || !after) return ''

  const name = (l: Line) => (after.lines.some((x) => x !== l && x.req.label === l.req.label) ? `${l.req.label} for ${l.group}` : l.req.label)
  const pairs = after.lines.flatMap((l) => {
    const old = before.lines.find((x) => x.key === l.key)
    return old ? [{ old, l, step: REACHED.indexOf(l.status) - REACHED.indexOf(old.status) }] : []
  }).sort((a, b) => breadth(a.l) - breadth(b.l))
  /** One sentence for every requirement that made the same move as the first. */
  const moved = (list: typeof pairs, status: (p: (typeof pairs)[number]) => Status, word: string) => {
    if (!list.length) return ''
    const same = list.filter((p) => status(p) === status(list[0])).map((p) => name(p.l))
    const names = same.length > 3 ? [...same.slice(0, 2), `${same.length - 2} more`] : same
    return `${listed(names)} ${same.length === 1 ? 'is' : 'are'} ${word} ${SAY[status(list[0])]}.`
  }
  const step = pairs.find((p) => !p.step && p.l.status === 'outstanding' && specific(p.l) && have(p.l) !== have(p.old))
  const said = [
    moved(pairs.filter((p) => p.step < 0), (p) => p.old.status, 'no longer'),
    moved(pairs.filter((p) => p.step > 0), (p) => p.l.status, 'now'),
    step ? `${name(step.l)}: ${have(step.l)} of ${step.l.need} ${step.l.unit}.` : '',
  ].filter(Boolean)
  if (said.length) return said.slice(0, 2).join(' ')

  const diff = after.earned + after.now + after.planned - before.earned - before.now - before.planned
  if (diff) return `${Math.abs(diff)} ${Math.abs(diff) === 1 ? 'credit' : 'credits'} ${diff > 0 ? 'added to' : 'removed from'} your total.`
  const stage = ([['earned', 'earned'], ['now', 'in progress'], ['planned', 'planned']] as const).find(([k]) => before[k] !== after[k])
  return stage ? `You now have ${after[stage[0]]} ${after[stage[0]] === 1 ? 'credit' : 'credits'} ${stage[1]}.` : ''
}
