import { helps, specific, type Line } from './audit'
import type { Context } from './context'
import { summarise, reviewsFor, type Summary } from './reviews'
import { chain, offering } from './roadmap'
import { eligibility, type Eligibility } from './rules'
import { FILLER, nearly, plain, search } from './search'
import { DAY_NAMES, check, clock, components, explain, running, sets, siblings } from './timetable'
import type { Course, Day, Planned, Section } from './types'

export type Filters = {
  text: string
  dept: string[]
  group: string[]
  level: number[]
  credits: number[]
  daysOff: Day[]
  notBefore: number | null
  notAfter: number | null
  /** Demo average of someone teaching it this term. */
  minRating: number | null
  /** Demo average of the course. */
  maxDifficulty: number | null
  /** Hours a week outside class, from one past syllabus or else demo reviews. */
  maxHours: number | null
  noPrereq: boolean
  eligible: boolean
  fits: boolean
  open: boolean
  offered: boolean
  counts: boolean
  /** Key of a requirement line. */
  req: string | null
  instructor: string | null
}
export const NO_FILTERS: Filters = {
  text: '', dept: [], group: [], level: [], credits: [], daysOff: [], notBefore: null, notAfter: null, minRating: null, maxDifficulty: null, maxHours: null,
  noPrereq: false, eligible: false, fits: false, open: false, offered: false, counts: false, req: null, instructor: null,
}
const WEEK: Day[] = [1, 2, 3, 4, 5]

const pack = (v: unknown) => String(v).replace(/[^A-Za-z0-9.]/gu, (c) => `_${c.codePointAt(0)!.toString(36)}_`)
const unpack = (v: string) => v.replace(/_([a-z0-9]+)_/g, (_, n) => String.fromCodePoint(parseInt(n, 36)))

/** Uses only characters a URL never changes, such as 'dept-Economics-History~fits-1'. Empty when nothing is set. */
export const encode = (filters: Filters): string =>
  Object.entries(filters).flatMap(([key, v]) => {
    const values = Array.isArray(v) ? v : v === null || v === '' || v === false ? [] : [v === true ? 1 : v]
    return values.length ? [[key, ...values.map(pack)].join('-')] : []
  }).join('~')

const number = (v: string) => (/^\d+(\.\d+)?$/.test(v) ? [Number(v)] : [])
const NUMBERS = ['level', 'credits']
const TEXTS = ['req', 'instructor']
export function decode(text: string): Filters {
  const out: Record<string, unknown> = { ...NO_FILTERS }
  for (const part of text.split('~')) {
    const [key, ...raw] = part.split('-')
    if (!raw.length || !Object.hasOwn(NO_FILTERS, key)) continue
    let values: string[]
    try { values = raw.map(unpack).filter(Boolean) } catch { continue }
    if (!values.length) continue
    const empty = NO_FILTERS[key as keyof Filters]
    if (key === 'daysOff') out[key] = WEEK.filter((d) => values.includes(String(d)))
    else if (NUMBERS.includes(key)) out[key] = values.flatMap(number)
    else if (Array.isArray(empty)) out[key] = values
    else if (typeof empty === 'boolean') out[key] = values[0] === '1'
    else if (key === 'text' || TEXTS.includes(key)) out[key] = values[0]
    else out[key] = number(values[0])[0] ?? null
  }
  return out as Filters
}

/** Words that shape a sentence but describe no course. */
const SOFT = new Set(('interesting elective electives course courses class classes section sections lecture lectures that which with some find show me i im id want need like would looking '
  + 'cool fun good great best nice please any my have has having are is be where what can take taking taught teaching something anything about level credit credits professor professors prof '
  + 'instructor instructors teacher teachers this term semester next still only also but not no at from it dont do on and or requirement requirements remaining satisfy satisfies fulfil fulfill count counts toward towards').split(' '))
const VOCAB = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'prerequisite', 'prerequisites', 'timetable', 'schedule', 'professor', 'professors', 'instructor', 'instructors',
  'requirement', 'workload', 'remaining', 'manageable', 'eligible', 'morning', 'evening', 'afternoon', 'highly', 'rated', 'without', 'classes', 'courses', 'sections', 'electives', 'before', 'after']
const EASY = 2.5
const HIGH = 4
const MANAGEABLE = 7

const DAY = '(?:mon|tue|wed|thu|fri)[a-z]*'
const LIST = `${DAY}(?:(?: and| or)? ${DAY})*`
const TIME = '(\\d{1,2}(?::\\d\\d)? ?(?:am|pm)?|noon)(?![\\d.])'
const daysIn = (s: string) => WEEK.filter((d) => s.split(' ').some((w) => new RegExp(`^${DAY}$`).test(w) && w.startsWith(DAY_NAMES[d].toLowerCase().slice(0, 3))))
/** Without am or pm, hours up to `pm` are read as afternoon. */
function minutes(text: string, pm: number) {
  if (text === 'noon') return 720
  const [, h, m, half] = /^(\d+)(?::(\d+))? ?(am|pm)?$/.exec(text)!
  const hour = half ? (Number(h) % 12) + (half === 'pm' ? 12 : 0) : Number(h) <= pm ? Number(h) + 12 : Number(h)
  const total = hour * 60 + Number(m ?? 0)
  return total <= 1440 ? total : null
}
const either = (days: Day[]) => days.map((d) => DAY_NAMES[d]).join(' and ')

/** Reads everyday phrases. Fixed rules only, so the same words always mean the same thing. */
export function parseIntent(ctx: Context, query: string): { filters: Filters; read: string[] } {
  const { uni, audit, term } = ctx
  const f: Filters = { ...NO_FILTERS }
  const read: string[] = []
  const typed = query.trim()
  const asCode = plain(typed).replace(/ /g, '')
  const isCode = uni.courses.some((c) => plain(c.code).replace(/ /g, '').startsWith(asCode))
  if (!asCode || isCode) return { filters: { ...f, text: typed }, read }

  let q = ` ${typed.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'\u2019]/g, '').replace(/\b([ap])\.? ?m\b\.?/g, '$1m').replace(/(\d)([.:])(?=\d)/g, (_, d, c) => `${d}${c === '.' ? '\u0001' : '\u0002'}`)
    .replace(/[^a-z0-9+\u0001\u0002]+/g, ' ').replace(/\u0001/g, '.').replace(/\u0002/g, ':').trim()} `
  q = q.replace(/[a-z]{5,}/g, (w) => (VOCAB.includes(w) ? w : VOCAB.find((v) => nearly(w, v)) ?? w))
  /** Consumes every match, so a word is never read twice. Return false to leave it. */
  const take = (pattern: string, use: (...groups: string[]) => string | false) => {
    q = q.replace(new RegExp(` (?:${pattern})(?= )`, 'g'), (all, ...rest) => {
      const say = use(...rest.slice(0, -2).map((g) => g ?? ''))
      if (say === false) return all
      if (!read.includes(say)) read.push(say)
      return ' '
    })
  }

  take(`(?:no|not on|without|avoid|skip|except)(?: any)?(?: classes| class)?(?: on)? (${LIST})(?: classes| class| lectures)?|(?:free|clear) (${LIST})|(${LIST}) (?:off|free)`, (...g) => {
    const days = daysIn(g.slice(0, 3).join(' '))
    f.daysOff = WEEK.filter((d) => f.daysOff.includes(d) || days.includes(d))
    return `No ${days.map((d) => DAY_NAMES[d]).join(' or ')} classes`
  })
  take(`(?:only )?(?:on )?(${LIST})(?: classes| class)?(?: only)?`, (g) => {
    const days = daysIn(g)
    f.daysOff = WEEK.filter((d) => !days.includes(d))
    return `Only ${either(days)}`
  })
  const early = (at: number | null) => at !== null && ((f.notBefore = at), `Nothing before ${clock(at)}`)
  const late = (at: number | null) => at !== null && ((f.notAfter = at), `Nothing after ${clock(at)}`)
  take(`(?:between|from) ${TIME} (?:and|to|until) ${TIME}`, (a, b) => {
    const [from, to] = [minutes(a, 6), minutes(b, 9)]
    if (from === null || to === null || from >= to) return false
    f.notBefore = from
    f.notAfter = to
    return `Between ${clock(from)} and ${clock(to)}`
  })
  const NONE = '(?:nothing|none|not|no(?: classes| class| courses)?)(?: that)?(?: starts?| starting| ends?| ending)?'
  take(`${NONE} (?:before|earlier than) ${TIME}`, (t) => early(minutes(t, 6)))
  take(`${NONE} (?:after|past|later than) ${TIME}`, (t) => late(minutes(t, 9)))
  take(`(?:starts?|starting|begins?|beginning)?(?: ?(?:after|from|at or after|no earlier than)) ${TIME}|${TIME} (?:or later|onwards?)`, (a, b) => early(minutes(a || b, 6)))
  take(`(?:ends?|ending|done|finish(?:es|ed)?|over)?(?: ?(?:before|by|until|no later than)) ${TIME}`, (t) => late(minutes(t, 9)))
  take('(?:no|not|without|avoid|skip)(?: in)?(?: the)?(?: early)? mornings?(?: classes| class)?|(?:in the )?afternoons?(?: classes| class)?(?: only)?', () => early(720))
  take('(?:no|not|without|avoid|skip)(?: in)?(?: the)? (?:evenings?|nights?)(?: classes| class)?', () => late(1020))
  take('(?:in the )?(?:evenings?|nights?)(?: classes| class)?(?: only)?', () => early(1020))
  take('(?:in the )?mornings?(?: classes| class)?(?: only)?', () => late(720))
  take('(?:not|no|nothing)(?: too)? early(?: classes)?|late starts?|sleep in', () => early(600))

  const untimed = `No class times for ${uni.short} yet`
  if (uni.noSections && read.length) {
    Object.assign(f, { daysOff: [], notBefore: null, notAfter: null })
    read.splice(0, read.length, untimed)
  }

  take('(?:with |has |have )?(?:no|without|zero)(?: any)? prereq[a-z]*|prereq[a-z]* free', () => ((f.noPrereq = true), 'No prerequisites'))
  const levels = [...new Set(uni.courses.map((c) => c.level))].sort((a, b) => a - b)
  take('([1-9])00(\\+| plus)?(?: or (?:[1-9])00)? ?levels?(\\+| or (?:higher|above|up))?|([1-9])00(\\+)', (a, plus, up, b, plus2) => {
    const from = Number(a || b) * 100
    if (plus || up || plus2) f.level = levels.filter((l) => l >= from)
    f.level = [...new Set([...f.level, from])].sort((x, y) => x - y)
    return plus || up || plus2 ? `${from}-level or higher` : `${from}-level`
  })
  take('upper(?: level| year)', () => ((f.level = [...new Set([300, ...levels.filter((l) => l >= 300)])]), '300-level or higher'))
  take('(first|second|third|fourth) year', (n) => {
    const level = (['first', 'second', 'third', 'fourth'].indexOf(n) + 1) * 100
    f.level = [...f.level, level]
    return `${level}-level`
  })
  take('half (?:credits?|courses?)', () => ((f.credits = [...f.credits, 0.5]), '0.5 credits'))
  take('(\\d(?:\\.\\d)?) credits?', (n) => ((f.credits = [...f.credits, Number(n)]), `${n} ${n === '1' ? 'credit' : 'credits'}`))

  take('(?:(?:rated|rating)(?: (?:of|over|above|at least))? |at least )([1-4](?:\\.\\d)?|5)(?:\\+| or (?:higher|more|above|better)| stars?)?', (n) => ((f.minRating = Number(n)), `Professor rated ${n} or higher`))
  take('(?:highly|high|top|best|well|good|great) ?(?:rated|rating|ratings)(?: (?:professors?|profs?|instructors?|teachers?|lecturers?))?|(?:good|great|best|top|excellent|amazing) (?:professors?|profs?|instructors?|teachers?|lecturers?|teaching)',
    () => ((f.minRating = HIGH), `Professor rated ${HIGH} or higher`))
  take('(?:under|below|less than|at most|up to|max|maximum) (\\d{1,2}) hours?(?: (?:a|per) week)?(?: of)?(?: work)?', (n) => ((f.maxHours = Number(n)), `Up to ${n} hours a week`))
  take('(?:a )?(?:manageable|light|lighter|low|small|easy|reasonable|less|little)(?: amount of)? (?:workload|work load|work|homework)|not(?: too)? much (?:work|homework)',
    () => ((f.maxHours = MANAGEABLE), `Up to ${MANAGEABLE} hours a week`))
  take('easy|easier|easiest|bird|not(?: too| very)? (?:hard|difficult)|low difficulty', () => ((f.maxDifficulty = EASY), `Difficulty ${EASY} or lower`))
  take('(?:that |which )?(?:i|im|i am) (?:can|could|may|am able to|able to|allowed to|qualify for|eligible (?:for|to))(?: (?:take|for|do))?(?: now)?|eligible', () => ((f.eligible = true), 'You can take it'))
  take('(?:that |which |will )*(?:fits?|fitting|works?|goes)(?: (?:in|into|with|around|on))?(?: (?:my|the|this))?(?: current)? (?:timetable|schedule|calendar|week|classes|commitments|job)|(?:no|without) (?:conflicts?|clash(?:es)?|overlaps?)|conflict free',
    () => (uni.noSections ? untimed : ((f.fits = true), 'Fits your timetable')))
  take('(?:with )?open(?: (?:sections?|seats?|spots?|spaces?|classes|courses))?|(?:with )?(?:seats|spots|space|spaces)(?: (?:left|available|open))?|not full', () => (uni.noSections ? untimed : ((f.open = true), 'Open sections')))
  const season = plain(term.name)
  take(`(?:offered|running|available)(?: (?:in|this|for))?(?: (?:${season}|${term.season}|term|semester))?|(?:in |this )?(?:${season}|${term.season})(?: term| semester)?|this (?:term|semester)`,
    () => ((f.offered = true), `Offered in ${term.name}`))

  // A requirement: named by its area system ('breadth', 'core') or its own words, else anything still needed.
  const asks = / (?:requirements?|satisf[a-z]*|fulfil[a-z]*|counts?|remaining|outstanding|need|needed) /.test(q)
  // Students use both words, but only the school's own counts without 'requirement' beside it.
  const area = [plain(uni.groupLabel).split(' ')[0], ...(asks ? ['breadth', 'core'] : [])].find((w) => w && q.includes(` ${w} `))
  const own = (l: Line) => plain(l.req.label).split(' ').filter((w) => w.length > 3 && !/^(credits?|courses?|requirements?|level)$/.test(w))
  const lines = [...(audit?.lines ?? [])].filter(specific).sort((a, b) => Number(b.status === 'outstanding') - Number(a.status === 'outstanding'))
  const named = asks ? lines.find((l) => own(l).length && own(l).every((w) => q.includes(` ${w} `))) : undefined
  const line = named ?? (area ? lines.find((l) => l.req.kind === 'spread') : undefined)
  if (line) {
    f.req = line.key
    for (const w of [area ?? '', ...own(line)]) q = q.replace(` ${w} `, ' ')
    read.push(`Counts toward ${line.req.label}`)
  } else if (/ (?:requirements?|satisf[a-z]*|fulfil[a-z]*|counts? towards?|remaining|outstanding) /.test(q) || area) {
    f.counts = true
    if (area) q = q.replace(` ${area} `, ' ')
    read.push('Counts toward something you need')
  }

  // A surname alone stays a plain search, which already finds who teaches what this term.
  const cue = / (?:with|by|prof|professor|dr|instructor) /.test(q)
  const people = uni.instructors.filter((i) => {
    const parts = plain(i.name).split(' ')
    if (q.includes(` ${parts.join(' ')} `)) return true
    return cue && q.split(' ').some((w) => w === parts.at(-1) || (w.length > 4 && !SOFT.has(w) && nearly(w, parts.at(-1)!)))
  })
  const exact = people.filter((i) => q.includes(` ${plain(i.name)} `))
  const person = exact.length === 1 ? exact[0] : people.length === 1 ? people[0] : undefined
  if (person) {
    f.instructor = person.id
    const parts = plain(person.name).split(' ')
    q = q.split(' ').filter((w) => !parts.includes(w) && !nearly(w, parts.at(-1)!)).join(' ')
    q = ` ${q.replace(/\b(?:by|dr)\b/g, '').trim()} `
    read.push(`With ${person.name}`)
  }

  const words = q.replace(/[+:]/g, ' ').split(' ').filter((w) => w && !SOFT.has(w) && !FILLER.test(w))
  /** Names whose first words these are: 'econ', 'comp sci', 'living things', or initials. */
  const starts = (names: string[], from: string[], least: number) => names.filter((name) => {
    const full = plain(name).split(' ').filter((w) => !FILLER.test(w))
    if (from.length === 1 && full.length > 1 && from[0].length > 1 && from[0] === full.map((w) => w[0]).join('')) return true
    return from.length >= Math.min(least, full.length) && from.length <= full.length && from.every((w, i) => {
      const stem = w.replace(/s$/, '')
      return w === full[i] || (stem.length > 2 && full[i].startsWith(stem)) || (w.length > 5 && nearly(w, full[i]))
    })
  })
  const unique = (list: (string | undefined)[]) => [...new Set(list.flatMap((x) => x || []))]
  const [depts, groups] = [unique(uni.courses.map((c) => c.dept)), unique(uni.courses.map((c) => c.group))]
  const found: { words: string[]; dept: string[]; group: string[] }[] = []
  const rest: string[] = []
  for (let i = 0; i < words.length;) {
    let hit: (typeof found)[number] | undefined
    for (let n = Math.min(5, words.length - i); n && !hit; n--) {
      const some = words.slice(i, i + n)
      const dept = starts(depts, some, 1)
      const group = dept.length ? [] : starts(groups, some, 2)
      if (dept.length || group.length) hit = { words: some, dept, group }
    }
    if (hit) found.push(hit)
    else rest.push(words[i])
    i += hit?.words.length ?? 1
  }
  const structured = read.length > 0
  if (!rest.length && found.length) {
    f.dept = unique(found.flatMap((x) => x.dept))
    f.group = unique(found.flatMap((x) => x.group))
    read.push(...f.dept, ...f.group)
  } else if (rest.length) {
    // 'Labour economics' is a subject of its own, so the department stays part of the search.
    const kept: string[] = []
    const lost: string[] = []
    for (const w of words) (/\d/.test(w) || search(uni, [...kept, w].join(' '), term.id).length ? kept : lost).push(w)
    if (!lost.length && !structured) return { filters: { ...f, text: typed }, read }
    if (!kept.length && !structured) return { filters: { ...f, text: typed }, read: [] }
    f.text = kept.join(' ')
    if (kept.length) read.push(`"${f.text}"`)
    if (lost.length) read.push(`Ignored "${lost.join(' ')}"`)
  }
  return { filters: f, read }
}

export type Found = {
  course: Course
  fit: Eligibility
  /** Unfinished requirements it moves forward, without totals any course adds to. */
  helping: Line[]
  fitTimes: { state: 'fits' | 'unknown' | 'clash' | 'none'; text: string; /** One full set that fits. */ sets: Section[] | null }
  /** Demo reviews of the course, whoever taught it. */
  rating: Summary | null
  planned?: Planned
  reasons: string[]
}

type Memo = { found: Map<string, Found>; free: Map<Section, boolean>; people: Map<string, Summary | null>; running: Section[] }
/** Discovery runs on each keystroke, and nothing here changes until the student's own data does. */
const memos = new WeakMap<Context, Memo>()
function memo(ctx: Context): Memo {
  let m = memos.get(ctx)
  if (!m) memos.set(ctx, (m = { found: new Map(), free: new Map(), people: new Map(), running: running(ctx.uni, ctx.profile, ctx.term.id) }))
  return m
}
function once<K, V>(map: Map<K, V>, key: K, make: () => V): V {
  if (!map.has(key)) map.set(key, make())
  return map.get(key)!
}

/** Clear of other classes and busy times. A short walk is allowed: it is a warning, not an overlap. */
const free = (ctx: Context, s: Section) => once(memo(ctx).free, s, () => {
  const fit = check(ctx, s)
  return !fit.overlaps.length && !fit.block
})
const person = (ctx: Context, id: string) => once(memo(ctx).people, id, () => summarise(reviewsFor(ctx, { instructor: id })))
/** The first complete set, preferring one with open seats. */
const pick = (ctx: Context, course: Course, ok: (s: Section) => boolean, some: (s: Section) => boolean = () => true) => {
  const first = (test: (s: Section) => boolean) => {
    for (const list of sets(ctx.uni, course.code, ctx.term.id, test)) if (list.some(some)) return list
  }
  return first((s) => s.status === 'open' && ok(s)) ?? first((s) => s.status !== 'full' && ok(s)) ?? first(ok) ?? null
}

function timesFor(ctx: Context, course: Course): Found['fitTimes'] {
  const { uni, term, profile } = ctx
  const all = siblings(uni, course.code, term.id)
  if (!all.length) return { state: 'none', text: uni.noSections ? 'Class times not in Pathway' : term.published ? `No sections in ${term.name}` : `${term.name} sections are not published yet`, sets: null }
  const set = pick(ctx, course, (s) => s.meetings !== 'tba' && free(ctx, s))
  if (set) {
    const full = set.filter((s) => s.status === 'full').map((s) => s.code)
    const mine = memo(ctx).running.filter((s) => s.course !== course.code)
    const open = profile.plan.some((p) => p.term === term.id && p.code !== course.code && !p.sections.length) || mine.some((s) => s.meetings === 'tba')
    const text = full.length ? `Fits, but ${full.join(' and ')} ${full.length > 1 ? 'are' : 'is'} full`
      : open ? `Fits the ${term.name} times you have so far`
      : mine.length || profile.blocks.length ? `Fits your ${term.name} timetable` : `Has times in ${term.name}`
    return { state: 'fits', text, sets: set }
  }
  if (pick(ctx, course, (s) => free(ctx, s))) return { state: 'unknown', text: 'Times not announced yet', sets: null }
  for (const comp of components(uni, course.code, term.id)) {
    const list = all.filter((s) => s.comp === comp && s.status !== 'cancelled')
    if (!list.length) return { state: 'none', text: `Cancelled in ${term.name}`, sets: null }
    if (!list.some((s) => free(ctx, s))) return { state: 'clash', text: `${explain(uni, check(ctx, list[0]))}${list.length > 1 ? `, and no other ${comp} fits` : ''}`, sets: null }
  }
  return { state: 'clash', text: 'No set of its sections fits together with your timetable', sets: null }
}

/** The best rated instructor in the sections shown, or in any section when none fits. */
function teacher(ctx: Context, course: Course, set: Section[] | null) {
  const ids = new Set((set ?? siblings(ctx.uni, course.code, ctx.term.id).filter((s) => s.status !== 'cancelled')).flatMap((s) => s.instructor ?? []))
  return [...ids].flatMap((id) => {
    const summary = person(ctx, id)
    return summary && !summary.few ? [{ id, summary }] : []
  }).sort((a, b) => b.summary.overall - a.summary.overall)[0]
}

function reasonsFor(ctx: Context, { course, fit, helping, fitTimes }: Omit<Found, 'reasons'>): string[] {
  if (fit.status === 'taken') return []
  const { uni, profile } = ctx
  const out: string[] = []
  const first = helping[0]
  if (first) out.push(`Counts toward ${first.req.label}${first.req.kind === 'spread' ? `: ${course.group!.split(/ and (?:its|their) /)[0]}` : ''}`)
  const busy = memo(ctx).running.some((s) => s.course !== course.code) || profile.blocks.length > 0
  if (fitTimes.state === 'fits' && busy) out.push(fitTimes.text)
  const best = teacher(ctx, course, fitTimes.sets)
  if (best && best.summary.overall >= HIGH)
    out.push(`Taught by ${uni.instructors.find((i) => i.id === best.id)?.name}, rated ${best.summary.overall.toFixed(1)} from ${best.summary.count} demo reviews`)
  if (course.syllabus && course.syllabus.hours[1] <= MANAGEABLE) {
    const [low, high] = course.syllabus.hours
    out.push(`About ${low === high ? low : `${low} to ${high}`} hours a week in one past syllabus`)
  }
  if (!course.prereq && fit.status === 'eligible') out.push('No prerequisites')
  const later = chain(uni, course.code).unlocks.filter((c) => !profile.attempts.some((a) => a.code === c) && !profile.plan.some((p) => p.code === c))
  if (later.length) out.push(`Unlocks ${later.length} later ${later.length === 1 ? 'course' : 'courses'}`)
  return out.slice(0, 3)
}

export const facts = (ctx: Context, course: Course): Found => once(memo(ctx).found, course.code, () => {
  const { uni, profile, term, audit } = ctx
  const planned = profile.plan.find((p) => p.code === course.code)
  const base = {
    course, planned,
    fit: eligibility(uni, course, profile, planned?.term ?? term.id),
    helping: (audit?.lines ?? []).filter((l) => specific(l) && helps(l, course)),
    fitTimes: timesFor(ctx, course),
    rating: summarise(reviewsFor(ctx, { course: course.code })),
  }
  return { ...base, reasons: reasonsFor(ctx, base) }
})

/** What helps this student most comes first. Courses they can't add sink to the bottom. */
function usefulness(ctx: Context, x: Found) {
  const usable = x.fit.status !== 'taken' && x.fit.status !== 'blocked' && !x.planned
  const able = { eligible: 2, conditional: 1, unknown: 0, blocked: 0, taken: -5 }[x.fit.status]
  const times = { fits: 3, unknown: 2, none: 1, clash: 0 }[x.fitTimes.state]
  // No reviews is not a bad review, so it sits at the middle of the scale.
  return (usable ? 1e4 : 0) + (x.helping.length ? 1e3 : 0) + able * 100 + times * 10 + (teacher(ctx, x.course, x.fitTimes.sets)?.summary.overall ?? 3)
}

type Off = Partial<Filters>
/** Gives the reason a course is left out, or nothing when it passes. */
type CourseFilter = { off: Off; fails: (x: Found) => string | false | undefined }
/** `unsure` marks sections the data can't answer for. `some` needs one matching section in the set, not all of them. */
type SectionFilter = { off: Off; ok: (s: Section) => boolean; unsure?: (s: Section) => boolean; some?: true; why: string; unknown?: string }

export function discover(ctx: Context, filters: Filters): { results: Found[]; hidden: { why: string; count: number; off: Off }[] } {
  const { uni, term, audit } = ctx
  const f = filters
  const byCourse: CourseFilter[] = []
  const bySection: SectionFilter[] = []
  const matched = f.text.trim() ? search(uni, f.text, term.id) : uni.courses
  const place = new Map(matched.map((c, i) => [c.code, i]))

  if (f.dept.length) byCourse.push({ off: { dept: [] }, fails: (x) => !f.dept.includes(x.course.dept) && 'In other departments' })
  if (f.group.length) byCourse.push({ off: { group: [] }, fails: (x) => !f.group.includes(x.course.group ?? '') && `In another ${plain(uni.groupLabel)} area`.replace('area area', 'area') })
  if (f.level.length) byCourse.push({ off: { level: [] }, fails: (x) => !f.level.includes(x.course.level) && 'At another level' })
  if (f.credits.length) byCourse.push({ off: { credits: [] }, fails: (x) => !f.credits.includes(x.course.credits) && 'Worth a different number of credits' })
  if (f.maxDifficulty !== null) byCourse.push({ off: { maxDifficulty: null }, fails: ({ rating }) =>
    !rating ? 'No demo reviews, so difficulty is unknown' : rating.difficulty > f.maxDifficulty! && `Difficulty above ${f.maxDifficulty}` })
  if (f.maxHours !== null) byCourse.push({ off: { maxHours: null }, fails: (x) => {
    const hours = x.course.syllabus?.hours[1] ?? x.rating?.hours ?? null
    return hours === null ? 'Workload unknown' : hours > f.maxHours! && `Can take more than ${f.maxHours} hours a week`
  } })
  if (f.noPrereq) byCourse.push({ off: { noPrereq: false }, fails: (x) => x.course.prereq && 'Has prerequisites' })
  if (f.eligible) byCourse.push({ off: { eligible: false }, fails: ({ fit }) =>
    fit.status === 'unknown' ? "Prerequisites we can't confirm" : fit.status === 'taken' ? 'Already completed or in progress' : fit.status === 'blocked' && fit.label })
  if (f.offered) byCourse.push({ off: { offered: false }, fails: (x) => ({ confirmed: '', usual: '', unusual: `Not offered in ${term.name}`, unknown: 'No usual term listed' })[offering(uni, x.course, term)] })
  if (f.counts) byCourse.push({ off: { counts: false }, fails: (x) => (!audit ? 'Choose a degree to see what counts' : !x.helping.length && 'Not counting toward anything you still need') })
  if (f.req !== null) {
    const line = audit?.lines.find((l) => l.key === f.req)
    byCourse.push({ off: { req: null }, fails: (x) =>
      !line ? 'That requirement is not in your degree plan' : !helps(line, x.course) && (line.status === 'outstanding' ? `Not counting toward ${line.req.label}` : `${line.req.label} needs nothing more`) })
  }

  const timed = (test: (m: { day: Day; start: number; end: number }) => boolean) => ({
    ok: (s: Section) => s.meetings === 'async' || (Array.isArray(s.meetings) && s.meetings.every(test)),
    unsure: (s: Section) => s.meetings === 'tba', unknown: 'Times not announced yet',
  })
  if (f.daysOff.length) bySection.push({ off: { daysOff: [] }, why: `Needs class on ${f.daysOff.map((d) => DAY_NAMES[d]).join(' or ')}`, ...timed((m) => !f.daysOff.includes(m.day)) })
  if (f.notBefore !== null) bySection.push({ off: { notBefore: null }, why: `Starts before ${clock(f.notBefore)}`, ...timed((m) => m.start >= f.notBefore!) })
  if (f.notAfter !== null) bySection.push({ off: { notAfter: null }, why: `Ends after ${clock(f.notAfter)}`, ...timed((m) => m.end <= f.notAfter!) })
  if (f.open) bySection.push({ off: { open: false }, why: 'No open sections', ok: (s) => s.status === 'open' })
  if (f.fits) bySection.push({ off: { fits: false }, why: 'Overlaps your timetable', ok: (s) => s.meetings !== 'tba' && free(ctx, s), unsure: (s) => s.meetings === 'tba', unknown: 'Times not announced yet' })
  // An unnamed tutorial says nothing when the lecture names its professor.
  const unnamed = (s: Section) => siblings(uni, s.course, s.term).every((x) => !x.instructor)
  if (f.instructor !== null) {
    const name = uni.instructors.find((i) => i.id === f.instructor)?.name ?? 'that instructor'
    bySection.push({ off: { instructor: null }, some: true, why: `Not taught by ${name} in ${term.name}`, ok: (s) => s.instructor === f.instructor, unsure: unnamed, unknown: 'Professor not announced yet' })
  }
  if (f.minRating !== null) bySection.push({
    off: { minRating: null }, some: true, why: `Professor rated under ${f.minRating}`, unknown: 'No professor rating yet',
    ok: (s) => !!s.instructor && (person(ctx, s.instructor)?.overall ?? 0) >= f.minRating!,
    unsure: (s) => (s.instructor ? !person(ctx, s.instructor) : unnamed(s)),
  })

  // Without class times nothing could pass, and that would say something about the courses that nobody knows.
  if (uni.noSections) bySection.length = 0

  /** One set of sections has to pass every filter at once. */
  const setFor = (course: Course, list: SectionFilter[]) => {
    const [every, some] = [list.filter((x) => !x.some), list.filter((x) => x.some)]
    return pick(ctx, course, (s) => every.every((x) => x.ok(s)), (s) => some.every((x) => x.ok(s)))
  }

  const results: Found[] = []
  const hidden = new Map<string, { why: string; count: number; off: Off }>()
  const hide = (why: string, off: Off) => {
    const key = `${why}|${Object.keys(off)}`
    hidden.set(key, { why, off, count: (hidden.get(key)?.count ?? 0) + 1 })
  }
  for (const course of uni.courses) {
    const x = facts(ctx, course)
    const failed = byCourse.flatMap(({ off, fails }) => {
      const why = fails(x)
      return why ? [{ why, off }] : []
    })
    if (!place.has(course.code)) failed.push({ why: `Does not match "${f.text.trim()}"`, off: { text: '' } })
    // Dropping one filter can't bring back a course that two of them remove.
    if (failed.length > 1) continue
    const set = bySection.length ? setFor(course, bySection) : null
    if (!bySection.length || set) {
      if (failed.length) {
        // A plain search is not a filter: what it does not match needs no explaining.
        if (!('text' in failed[0].off) || byCourse.length + bySection.length) hide(failed[0].why, failed[0].off)
        continue
      }
      // Show times that match the filters, when they also fit the timetable.
      const shown = set && x.fitTimes.state === 'fits' ? setFor(course, [...bySection, { off: {}, why: '', ok: (s) => s.meetings !== 'tba' && free(ctx, s) }]) : null
      if (!shown) results.push(x)
      else {
        const next = { ...x, fitTimes: { ...x.fitTimes, sets: shown } }
        results.push({ ...next, reasons: reasonsFor(ctx, next) })
      }
      continue
    }
    if (failed.length) continue
    for (const one of bySection) {
      const others = bySection.filter((o) => o !== one)
      if (others.length && !setFor(course, others)) continue
      const maybe = one.unsure && setFor(course, [...others, { ...one, ok: (s) => one.ok(s) || one.unsure!(s) }])
      hide(x.fitTimes.state === 'none' ? x.fitTimes.text : maybe ? one.unknown! : one.why, one.off)
    }
  }
  const score = new Map(results.map((x) => [x, usefulness(ctx, x)]))
  results.sort((a, b) => (f.text.trim() ? place.get(a.course.code)! - place.get(b.course.code)! : score.get(b)! - score.get(a)!) || a.course.code.localeCompare(b.course.code))
  return { results, hidden: [...hidden.values()].sort((a, b) => b.count - a.count) }
}

/** Best next courses for this term. At most two for the same need, and never two that exclude each other. */
export function suggest(ctx: Context, n: number): Found[] {
  const { uni, term } = ctx
  const used = new Map<string, number>()
  const out: Found[] = []
  const options = uni.courses.map((c) => facts(ctx, c))
    .filter((x) => (x.fit.status === 'eligible' || x.fit.status === 'conditional') && !x.planned && ['confirmed', 'usual'].includes(offering(uni, x.course, term)))
    .map((x) => ({ x, score: usefulness(ctx, x) - (x.fitTimes.state === 'clash' ? 1e4 : 0) }))
    .sort((a, b) => b.score - a.score || a.x.course.code.localeCompare(b.x.course.code))
  for (const { x } of options) {
    if (out.length >= n) break
    const need = x.helping[0]?.key ?? x.course.dept
    const excluded = out.some((o) => o.course.exclusions?.includes(x.course.code) || x.course.exclusions?.includes(o.course.code))
    if (excluded || (used.get(need) ?? 0) > 1) continue
    used.set(need, (used.get(need) ?? 0) + 1)
    out.push(x)
  }
  return out
}
