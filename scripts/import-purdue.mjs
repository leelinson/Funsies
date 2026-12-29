// Writes src/data/purdue-courses.json from pages saved out of Purdue's public Schedule of Classes and its admissions site.
// Run: node scripts/import-purdue.mjs <folder>. The folder holds banner/{catalog,sections,fall,summer}.json (search results), banner/details.jsonl (one page per course) and adm-*.html.
// Purdue's catalog site turns automated readers away, so nothing here comes from it.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { excerpt, slug, text } from './import-parse.mjs'
import { corequisite, prerequisite, restriction } from './purdue-parse.mjs'

const RAW = process.argv[2]
if (!RAW) throw new Error('Usage: node scripts/import-purdue.mjs <folder>')
const DATE = '2026-12-29'
const json = (name) => JSON.parse(readFileSync(join(RAW, 'banner', `${name}.json`), 'utf8'))
const code = (x) => `${x.subject} ${x.courseNumber}`
/** Undergraduate courses on the West Lafayette campus. Indianapolis has its own sections and rules, so it is left out rather than mixed in. */
const here = (x) => x.campusDescription === 'West Lafayette' && x.courseNumber < '50000'
const [spring, fall, summer] = ['sections', 'fall', 'summer'].map((n) => json(n).filter(here))
const catalog = new Map(json('catalog').map((c) => [`${c.subjectCode} ${c.courseNumber}`, c]))

const pages = {}
for (const line of readFileSync(join(RAW, 'banner/details.jsonl'), 'utf8').split('\n').filter(Boolean)) {
  const [kind, subject, number, body] = JSON.parse(line)
  if (body) (pages[kind] ??= new Map()).set(kind === 'linked' ? number : `${subject} ${number}`, body)
}
const page = (kind, c) => pages[kind]?.get(c)

const offered = [[fall, 'fall', 'Fall 2026'], [spring, 'spring', 'Spring 2027'], [summer, 'summer', 'Summer 2026']]
const byCourse = (list) => Map.groupBy(list, code)
const [inSpring, inFall, inSummer] = [spring, fall, summer].map(byCourse)

const CORE = { 'UC-Written Communication': 'Written communication', 'UC-Oral Communications': 'Oral communication', 'UC-Information Literacy': 'Information literacy', 'UC-Quantitative Reasoning': 'Quantitative reasoning', 'UC-Science': 'Science',
  'UC-Science, Tech & Society': 'Science, technology and society', 'UC-Humanities': 'Humanities', 'UC-Behavior/Social Science': 'Behavioral and social science', 'UC-AI Working Competency': 'AI working competency' }
const cores = Object.fromEntries(Object.values(CORE).map((name) => [name, []]))

/** 0 when the credits vary, which the app says. */
const creditsOf = (x) => (x.creditHourIndicator === 'TO' ? 0 : x.creditHourIndicator === 'OR' ? Math.max(x.creditHourLow, x.creditHourHigh) : x.creditHourLow ?? 0)
const small = /^(And|Of|The|In|For|To|A|An|On|With|Or|At|By|From)$/
const title = (words) => text(words).split(' ').map((w, i) => (i && small.test(w) ? w.toLowerCase() : w)).join(' ')

const courses = []
const names = new Set([...inSpring.keys(), ...inFall.keys(), ...inSummer.keys()].filter((c) => catalog.has(c)))
for (const c of [...names].sort()) {
  const runs = [...(inSpring.get(c) ?? []), ...(inFall.get(c) ?? []), ...(inSummer.get(c) ?? [])]
  const info = catalog.get(c)
  const full = page('getCourseDescription', c)
  const words = text((full ? full.split('</section>')[0] : info.courseDescription ?? '')).replace(/^Credit Hours: [^A-Z]*?\.\s+(?=\D)/, '')
  const [about, more] = excerpt(words)
  const before = page('getPrerequisites', c)
  const rule = before && prerequisite(before)
  const along = page('getCorequisites', c) && corequisite(page('getCorequisites', c))
  const parts = [rule !== 'none' && rule, along].filter(Boolean)
  const limit = page('getRestrictions', c) && restriction(page('getRestrictions', c))
  const core = [...new Set(runs.flatMap((x) => x.sectionAttributes).map((a) => CORE[text(a.description)]).filter(Boolean))]
  for (const name of core) cores[name].push(c)
  courses.push({
    code: c, title: title(info.courseTitle), credits: creditsOf(runs[0]), level: Math.floor(+info.courseNumber / 10000) * 10000, dept: text(info.subjectDescription).replace(/^[A-Z]+-/, ''),
    about: full || !/[a-z,]$/.test(about) ? about : `${about}...`, ...((more || !full) && { more: true }), ...(core.length && { group: core[0] }),
    ...(parts.length ? { prereq: parts.length > 1 ? { all: parts.flatMap((p) => p.all ?? [p]) } : parts[0] } : rule === 'none' && { noPrereq: true }),
    ...(limit && { restriction: limit }), seasons: offered.flatMap(([list, season]) => (list === fall ? inFall : list === spring ? inSpring : inSummer).has(c) ? [season] : []), date: DATE,
  })
}

const KIND = { Lecture: 'LEC', Laboratory: 'LAB', Recitation: 'RCT', Studio: 'STU', 'Distance Learning': 'DIS', 'Practice Study Observation': 'PSO', 'Laboratory Preparation': 'LPR', Clinic: 'CLN', Experiential: 'EXP', 'Individual Study': 'IND', Research: 'RSH', 'Travel Time': 'TRV', Presentation: 'PRS' }
const RANK = ['LEC', 'DIS', 'STU', 'IND', 'EXP', 'CLN', 'RSH', 'LPR', 'LAB', 'RCT', 'PSO', 'PRS', 'TRV']
const kindOf = (x) => KIND[x.scheduleTypeDescription.replace(/ \d$/, '').replace(/^Lab$/, 'Laboratory')] ?? 'CLASS'
const minutes = (t) => +t.slice(0, 2) * 60 + +t.slice(2)
const iso = (d) => d.replace(/(\d+)\/(\d+)\/(\d+)/, '$3-$1-$2')
const DAYS = [, 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
const people = new Map()
const places = new Map()
const ONLINE = /^(ASYNC|ONLINE|TBA|OFFCMP)$/

function person(name, dept) {
  const clean = text(name)
  const id = slug(clean)
  if (!people.has(id)) people.set(id, { id, name: clean, title: '', dept, taught: {} })
  return people.get(id)
}
const teach = (x, term) => x.faculty.length && [...x.faculty].sort((a, b) => Number(b.primaryIndicator) - Number(a.primaryIndicator)).map((f) => {
  const who = person(f.displayName, text(x.subjectDescription).replace(/^[A-Z]+-/, ''))
  const terms = (who.taught[code(x)] ??= [])
  if (!terms.includes(term)) terms.push(term)
  return who.id
})
for (const x of summer) if (names.has(code(x))) teach(x, 'Summer 2026')
for (const x of fall) if (names.has(code(x))) teach(x, 'Fall 2026')

/** Which sections go together. Banner lists every allowed combination for one section of each link group. */
function combine(list) {
  const single = list.filter((x) => !x.isSectionLinked)
  const by = new Map(list.map((x) => [x.courseReferenceNumber, x]))
  const groups = Map.groupBy(list.filter((x) => x.isSectionLinked), (x) => x.linkIdentifier)
  const combos = [...groups.values()].flatMap((group) => {
    const known = group.map((x) => page('linked', x.courseReferenceNumber)).find(Boolean)
    const found = known ? JSON.parse(known).linkedData : []
    return group.flatMap((x) => found.map((g) => [x, ...g.map((s) => by.get(s.courseReferenceNumber))])).filter((g) => g.every(Boolean))
  }).map((g) => g.sort((a, b) => RANK.indexOf(kindOf(a)) - RANK.indexOf(kindOf(b))))
  const size = Number(Object.entries(Object.groupBy(combos, (g) => g.length)).sort((a, b) => b[1].length - a[1].length)[0]?.[0] ?? 0)
  const linked = new Set(combos.filter((g) => g.length === size).flat())
  // shortcut: one course has one shape here, so its less common shape is left out and counted below, until a section can stand alone beside linked ones
  if (single.length >= linked.size) return single.map((x) => ({ x, comp: single.every((s) => kindOf(s) === kindOf(x)) ? kindOf(x) : 'CLASS' }))
  const slot = new Map()
  const goes = new Map()
  for (const g of combos.filter((c) => c.length === size)) {
    if (g.some((x, i) => slot.has(x) && slot.get(x) !== i)) continue
    g.forEach((x, i) => { slot.set(x, i); for (const y of g) if (y !== x) (goes.get(x) ?? goes.set(x, new Set()).get(x)).add(y.sequenceNumber) })
  }
  // Two parts of the same kind, such as a taught lab and a lab online, need names of their own.
  const names = []
  for (let i = 0; i < size; i++) {
    const kinds = new Set([...slot].filter(([, j]) => j === i).map(([y]) => kindOf(y)))
    const name = kinds.size === 1 ? [...kinds][0] : i ? 'PART' : 'MAIN'
    names.push(names.includes(name) ? `${name}${i + 1}` : name)
  }
  return [...slot].map(([x, i]) => {
    return { x, slot: i, comp: names[i], links: [...goes.get(x)].sort() }
  })
}

const sections = []
let left = 0
for (const [c, list] of [...inSpring].sort(([a], [b]) => (a < b ? -1 : 1))) {
  if (!names.has(c)) continue
  const picked = combine(list)
  left += list.length - picked.length
  for (const { x, comp, links } of picked.sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0) || (a.x.sequenceNumber < b.x.sequenceNumber ? -1 : 1))) {
    const rows = x.meetingsFaculty.map((m) => m.meetingTime)
    const timed = rows.filter((t) => t.beginTime)
    const meetings = [...new Map(timed.flatMap((t) => DAYS.flatMap((d, i) => (d && t[d] ? [[i, minutes(t.beginTime), minutes(t.endTime)]] : []))).map((m) => [m.join(), m])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const [from, to] = [rows.map((t) => iso(t.startDate)).sort()[0], rows.map((t) => iso(t.endDate)).sort().at(-1)]
    const room = [...new Set(timed.map((t) => t.building).filter((b) => b && !ONLINE.test(b)))]
    if (room.length === 1) places.set(room[0], text(timed.find((t) => t.building === room[0]).buildingDescription))
    const who = teach(x, 'Spring 2027')
    const own = title(x.courseTitle)
    sections.push({
      course: c, code: x.sequenceNumber, crn: x.courseReferenceNumber, comp,
      ...(own !== title(catalog.get(c).courseTitle) && !title(catalog.get(c).courseTitle).startsWith(own) && { topic: own }),
      // Only a distance section without hours is known to have none. Anything else has not been scheduled yet.
      meetings: meetings.length ? meetings : /Distance/.test(x.scheduleTypeDescription) && !/Hybrid|Synchronous/.test(x.instructionalMethodDescription ?? '') ? 'async' : 'tba',
      ...(links && { links }), ...(who && { instructor: who[0], ...(who.length > 1 && { also: who.slice(1) }) }),
      ...(from && (from !== '2027-01-11' || to !== '2027-05-01') && { from, to }), ...(room.length === 1 && { place: room[0].toLowerCase() }),
      status: !x.maximumEnrollment ? 'unknown' : x.openSection && x.seatsAvailable > 0 ? 'open' : 'full', seats: [x.enrollment, x.maximumEnrollment, x.waitCount],
    })
  }
}

const majors = new Map()
for (const file of readdirSync(RAW).filter((f) => /^adm-\w\.html$/.test(f))) for (const [card] of readFileSync(join(RAW, file), 'utf8').matchAll(/<article[\s\S]*?<\/article>/g)) {
  const [name, school, url] = [/card-title">([^<]*)/, /purdue-tax-tag">([^<]*)/, /href="([^"]*)"/].map((r) => r.exec(card)?.[1])
  if (name && school && url) majors.set(url, { name: text(name), school: text(school), url })
}

const rows = (o) => Object.entries(o).map(([k, v]) => `"${k}":${Array.isArray(v) ? `[\n${v.map((x) => JSON.stringify(x)).join(',\n')}\n]` : JSON.stringify(v)}`).join(',\n')
writeFileSync('src/data/purdue-courses.json', `{${rows({ date: DATE, sectionsDate: DATE, cores, courses, sections, instructors: [...people.values()].sort((a, b) => (a.id < b.id ? -1 : 1)), places: [...places].sort().map(([id, name]) => ({ id: id.toLowerCase(), name })), majors: [...majors.values()].sort((a, b) => (a.name < b.name ? -1 : 1)) })}\n}\n`)
console.log({ courses: courses.length, prereq: courses.filter((c) => c.prereq).length, none: courses.filter((c) => c.noPrereq).length, unread: courses.filter((c) => !c.prereq && !c.noPrereq).length, restricted: courses.filter((c) => c.restriction).length, noCredits: courses.filter((c) => !c.credits).length, sections: sections.length, leftOut: left, people: people.size, places: places.size, majors: majors.size, cores: Object.fromEntries(Object.entries(cores).map(([k, v]) => [k, v.length])) })
