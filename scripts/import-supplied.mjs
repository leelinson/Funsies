// Rewrites src/data/supplied.json from the 2027 master catalog a member of the project supplied: node scripts/import-supplied.mjs <catalog.docx>
// Its NYU class times are nobody's official page, so they stay in this file, apart from what import-data.mjs reads. Run that afterwards.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { slug, text } from './import-parse.mjs'

const DATE = '2026-12-29'
const part = (name) => execFileSync('unzip', ['-p', process.argv[2], name], { maxBuffer: 1 << 28, encoding: 'utf8' })
const links = new Map([...part('word/_rels/document.xml.rels').matchAll(/<Relationship [^>]*>/g)].map(([r]) => [/ Id="([^"]+)"/.exec(r)[1], / Target="([^"]+)"/.exec(r)[1]]))
const lines = [...part('word/document.xml').matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map(([p]) => ({
  // Double spaces and long dashes separate the parts of a line here, so they stay until the parts are taken out.
  line: [...p.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('').replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[e]), url: links.get(/r:id="([^"]+)"/.exec(p)?.[1]),
}))
const from = (start) => lines.findIndex((l) => l.line.startsWith(`${start} \u2014 `))
const [one, two, three, four] = ['Part I', 'Part II', 'Part III', 'Part IV'].map(from)

/** What the catalog calls each school, and the id of its Degree. The College and Stern are read from the bulletin instead. */
const NYU = { 'College of Dentistry': 'dentistry', Gallatin: 'gallatin', 'Liberal Studies': 'liberal-studies', 'NYU Abu Dhabi': 'abu-dhabi', 'NYU Shanghai': 'shanghai', 'Rory Meyers College of Nursing': 'nursing', 'School of Global Public Health': 'public-health',
  'School of Professional Studies': 'professional-studies', 'Silver School of Social Work': 'social-work', Steinhardt: 'steinhardt', 'Tandon School of Engineering': 'tandon', 'Tisch School of the Arts': 'tisch', Wagner: 'wagner', 'Non-school based programs': 'other', 'Other (UX)': 'other' }
/** Arts & Science and Rotman programs are read from the calendar. What is left at St. George is told apart by its award. */
const uoftSchool = (campus, award, name) => campus === 'UTM' ? 'mississauga' : campus === 'UTSC' ? 'scarborough' : /BASc/.test(award) ? 'engineering' : /MusBac/.test(award) ? 'music' : /BKin/.test(award) ? 'kinesiology' : /^BI$/.test(award) ? 'information' : /^Architectural|^Visual Studies/.test(name) ? 'architecture' : null

const programs = { uoft: [], nyu: [] }
let uni = 'uoft'
for (const { line, url } of lines.slice(one + 1, two)) {
  if (/^NYU \S \d+ entries/.test(line)) uni = 'nyu'
  const [, name, where, middle, award] = (uni === 'uoft' ? /^(.+?) \u2014 ([A-Z, ]+); ([^;]+); (.+?)\. Official/ : /^(.+?) \u2014 ([^;]+); (())(.+?)\. Official/).exec(line)?.filter((x, i) => uni === 'uoft' || i !== 4) ?? []
  if (!name) continue
  for (const place of uni === 'uoft' ? where.split(', ') : [where]) {
    const school = uni === 'uoft' ? uoftSchool(place, award, name) : NYU[place]
    if (!school) continue
    const kinds = uni === 'uoft' ? middle.toLowerCase().split(', ') : [/\(Minor\)/.test(name) ? 'minor' : /\/(?!.*Culture)|Dual/.test(name) ? 'dual' : 'major']
    for (const kind of kinds) programs[uni].push({ id: `${school}-${slug(name)}-${kind}`, name: `${text(name).replace(/ \((Minor|B[AS]|BFA)\)/g, uni === 'nyu' ? (_, a) => (a === 'Minor' ? '' : ` ${a}`) : '$&')}${uni === 'uoft' || kind === 'minor' ? ` ${kind}` : ''}`, kind, school, url })
  }
}

const WEEK = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const times = (s) => [...s.matchAll(/((?:\w{3}\/)*\w{3}) (\d\d):(\d\d)\u2013(\d\d):(\d\d)/g)]
  .flatMap(([, days, h1, m1, h2, m2]) => days.split('/').map((d) => [WEEK.indexOf(d), h1 * 60 + +m1, h2 * 60 + +m2])).sort((a, b) => a[0] - b[0] || a[1] - b[1])
const NAME = String.raw`[A-Z0-9]{1,4}(?: \[\d+\])?(?: \([A-Z]{3}\))?`
const GROUP = new RegExp(String.raw`(?:^|; |\u2014  ?)(${NAME}(?:, ${NAME})*): (.*?)(?=; ${NAME}(?:, ${NAME})*: |$|  )`, 'g')

// Labs about as long as their lecture, which shape alone can't tell apart.
const LABS = /^(PHYS-UA 1[12]|CHEM-UA 210|DHYG1-UD [12]02)$/
const courses = []
const sections = []
let school
for (const { line } of lines.slice(three + 2, four)) {
  const [, code, title, rest] = /^([A-Z0-9]+-[A-Z]{2} \S+) \u2014 (.*?) Description lookup(.*)$/.exec(line) ?? []
  if (!code) { if (NYU[line] || /^(College of Arts|Stern)/.test(line)) school = NYU[line]; continue }
  const named = /^Multiple published topic titles$/.test(title) ? /Titles: (.*?)(?:;|\.  )/.exec(rest)?.[1].split(/::? /)[0] ?? code : title
  courses.push({ code, title: text(named).replace(/::/g, ':').replace(/:$/, ''), ...(school && { school }) })
  const own = []
  // A course with topics lists its sections under each topic's name.
  const blocks = /  (.+?):   \u2014  /.test(rest) ? [...rest.matchAll(/  ([^\u2014]+?):   (\u2014  .*?)(?=  [^\u2014]+?:   \u2014  |$)/g)].map((m) => [m[1].replace(/^.*\.  /, ''), m[2]]) : [[null, rest.slice(rest.indexOf('\u2014'))]]
  for (const [topic, block] of blocks) for (const [, names, when] of block.matchAll(GROUP)) for (const n of names.split(', ')) {
    const meetings = times(when)
    own.push({ course: code, code: /^\S+/.exec(n)[0], meetings: meetings.length ? meetings : 'tba', ...(topic && !/^Section title not/.test(topic) && { topic: text(topic).replace(/^.*::? /, '') }) })
  }
  sections.push(...sorted(own))
}

/**
 * The catalog does not say which sections are lectures, recitations or labs. Tandon and Abu Dhabi put it in the section code. Elsewhere they are
 * told apart by shape: what meets for clearly less time a week than the main class is a shorter part, and one much longer meeting is a lab.
 * On the 119 sections that also have an official page this put every one on the right side.
 */
function sorted(own) {
  const minutes = (meetings) => meetings.reduce((t, [, a, b]) => t + b - a, 0)
  const timed = own.filter((s) => s.meetings !== 'tba')
  const twice = timed.filter((s) => new Set(s.meetings.map((m) => m[0])).size > 1)
  // A big lecture can list an exam hour as a third, longer meeting, which is not class time.
  const usual = (s) => minutes(s.meetings.filter(([, a, b]) => b - a <= 1.3 * Math.min(...s.meetings.map((m) => m[2] - m[1]))))
  const full = Math.max(0, ...(twice.length ? twice : timed).map(usual))
  const part = (s) => /(LE?C|LA?B|RE?C)\d*$/.exec(s.code)?.[1]
  const kind = (s) => {
    if (s.topic) return 'MAIN'
    const named = part(s)
    if (named) return { L: /B$/.test(named) ? 'LONG' : 'MAIN', R: 'SHORT' }[named[0]]
    if (timed.some(part)) return 'MAIN'
    if (minutes(s.meetings) < full * 0.6) return 'SHORT'
    return twice.length && !twice.includes(s) && (minutes(s.meetings) >= full * 1.3 || LABS.test(s.course)) ? 'LONG' : 'MAIN'
  }
  // Unscheduled rows beside timed ones don't say what they are, so nobody is asked to pick one.
  return (timed.length ? timed : own).map((s) => ({ ...s, comp: s.meetings === 'tba' ? 'MAIN' : kind(s) }))
}

const out = { date: DATE, programs, courses, sections }
writeFileSync(new URL('../src/data/supplied.json', import.meta.url), `${JSON.stringify(out).replace(/\},\{"(code|id|course)"/g, '},\n{"$1"')}\n`)
console.log({ uoftPrograms: programs.uoft.length, nyuPrograms: programs.nyu.length, courses: courses.length, sections: sections.length, timed: sections.filter((s) => s.meetings !== 'tba').length })
