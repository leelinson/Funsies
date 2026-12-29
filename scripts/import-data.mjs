// Rebuilds src/data/*.json from the universities' public pages: node scripts/import-data.mjs <empty folder outside the repo>
// Pages are fetched one at a time and kept in that folder, so a second run is offline. Never commit the folder.
// NYU's class search is left out on purpose: bulletins.nyu.edu/robots.txt disallows /class-search/api.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { excerpt, nyuBody, nyuRule, slug, text, uoftRule } from './import-parse.mjs'

const RAW = process.argv[2]
if (!RAW) throw new Error('Usage: node scripts/import-data.mjs <folder for downloaded pages>')
const TTB = 'https://api.easi.utoronto.ca/ttb/getPageableCourses'
const CALENDAR = 'https://artsci.calendar.utoronto.ca'
const NYU = 'https://bulletins.nyu.edu/undergraduate'

async function get(name, url, init) {
  const file = join(RAW, name)
  if (!existsSync(file) || !statSync(file).size) {
    const res = await fetch(url, init)
    if (!res.ok) throw new Error(`${res.status} for ${url}`)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, await res.text())
    await wait(250)
  }
  return { body: readFileSync(file, 'utf8'), date: statSync(file).mtime.toISOString().slice(0, 10) }
}
const save = (name, data) => writeFileSync(new URL(`../src/data/${name}.json`, import.meta.url), `${JSON.stringify(data, null, 0).replace(/\},\{"(code|id)"/g, '},\n{"$1"')}\n`)
const by = (list, key) => new Map(list.map((x) => [x[key], x]))

/* University of Toronto */

const SESSIONS = { 20269: 'Fall 2026', 20271: 'Winter 2027' }
const query = (page) => ({
  courseCodeAndTitleProps: { courseCode: '', courseTitle: '', courseSectionCode: '', searchCourseDescription: false },
  departmentProps: [], campuses: [], sessions: [...Object.keys(SESSIONS), '20269-20271'], requirementProps: [], instructor: '', courseLevels: [], deliveryModes: [],
  dayPreferences: [], timePreferences: [], divisions: ['ARTSC'], creditWeights: [], availableSpace: false, waitListable: false, page, pageSize: 20, direction: 'asc',
})
async function timetable() {
  const rows = []
  for (let page = 1, total = 1; rows.length < total; page++) {
    const { body, date } = await get(`ttb/${page}.json`, TTB, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(query(page)) })
    const found = JSON.parse(body).payload.pageableCourse
    if (!found.courses.length) break
    total = found.total
    rows.push(...found.courses.map((c) => ({ ...c, date })))
  }
  return rows
}
async function calendar() {
  const out = []
  for (let page = 0, last = 0; page <= last; page++) {
    const { body, date } = await get(`cal/${page}.html`, `${CALENDAR}/search-courses?page=${page}`)
    last = Math.max(last, ...[...body.matchAll(/[?&;]page=(\d+)/g)].map((m) => +m[1]))
    for (const block of body.split('<h3 class="js-views-accordion-group-header">').slice(1)) {
      const [, code, title] = /^([A-Z]{3}\d{3}[HY]\d) - (.+)$/.exec(text(block.split('</h3>')[0])) ?? []
      if (!code) continue
      const field = (name) => text(new RegExp(`views-label-field-${name}">[^<]*</strong>\\s*<(?:span|div) class="field-content">([\\s\\S]*?)</(?:span|div)>`).exec(block)?.[1] ?? '')
      out.push({ code, title, date, body: text(/views-field-body">([\s\S]*?)<\/div>/.exec(block)?.[1] ?? ''),
        prereq: field('prerequisite'), coreq: field('corequisite'), exclusion: field('exclusion'), breadth: field('breadth-requirements') })
    }
  }
  return out
}

const CORE = /^(ECO|RSM|MGT|CSC|STA|MAT|APM|ACT|PSY)/
const CODES = /\b[A-Z]{3}\d{3}[HY][01]\b/g
const GROUPS = [, 'Creative and cultural representations', 'Thought, belief and behaviour', 'Society and its institutions', 'Living things and their environment', 'Physical and mathematical universes']

async function uoft() {
  const [rows, pages] = [await timetable(), await calendar()]
  const [offered, listed] = [Map.groupBy(rows, (r) => r.code), by(pages, 'code')]
  const programs = readFileSync(new URL('../src/data/uoft.ts', import.meta.url), 'utf8')
  const keep = new Set([...offered.keys(), ...listed.keys()].filter((c) => CORE.test(c) || (c[3] === '1' && offered.has(c)) || programs.includes(c)))
  // Direct prerequisites from other subjects, so a student can add them to their history.
  for (const c of [...keep]) for (const p of `${listed.get(c)?.prereq ?? ''} ${text(offered.get(c)?.[0].cmCourseInfo?.prerequisitesText ?? '')}`.match(CODES) ?? []) if (offered.has(p) || listed.has(p)) keep.add(p)

  // The 15-credit limit counts each three-letter code, so a department with several codes gets one name per code.
  const names = new Map([...offered].map(([c, [r]]) => [c.slice(0, 3), r.department.name.replace(/^(Department|Dept\.?) of (the )?/i, '')]))
  const shared = Map.groupBy(names, ([, n]) => n)
  const dept = (code) => { const p = code.slice(0, 3); const n = names.get(p); return !n ? p : shared.get(n).length > 1 ? `${n} (${p})` : n }

  const people = new Map()
  const person = ({ firstName, lastName }, d) => {
    const name = `${firstName} ${lastName}`.trim()
    if (!lastName) return
    const id = slug(name)
    // shortcut: two people with one name share an id, split them when the source publishes an identifier
    if (!people.has(id)) people.set(id, { id, name, title: '', dept: d, taught: {} })
    return id
  }
  const courses = []
  const sections = []
  const places = new Map()
  for (const code of [...keep].sort()) {
    const runs = offered.get(code) ?? []
    const page = listed.get(code)
    const info = runs[0]?.cmCourseInfo ?? {}
    const breadth = [...(page?.breadth || (info.breadthRequirements ?? []).join(', ')).matchAll(/\((\d)\)/g)].map((m) => +m[1])
    const own = runs.flatMap((r) => r.sections)
    const lectures = own.filter((s) => s.teachMethod === 'LEC')
    const every = (codes) => lectures.length > 0 && lectures.every((s) => codes.includes(s.enrolmentInd))
    const prereq = uoftRule(page?.prereq || text(info.prerequisitesText ?? ''), page?.coreq || text(info.corequisitesText ?? ''))
    const exclusions = (page?.exclusion || text(info.exclusionsText ?? '')).match(/\b[A-Z]{3}[A-Z\d]\d{2}[HY]\d\b/g)?.filter((c) => c !== code)
    const [about, more] = excerpt(page?.body || text(info.description ?? ''))
    courses.push({
      code, title: page?.title ?? runs[0].name, credits: code[6] === 'Y' ? 1 : 0.5, level: +code[3] * 100, dept: dept(code), about, more,
      // shortcut: a course in two breadth categories is filed under the first, allow several when the audit can split credit
      ...(breadth.length && { group: GROUPS[breadth[0]] }),
      ...(prereq && { prereq }), ...(exclusions?.length && { exclusions: [...new Set(exclusions)] }),
      ...(every(['E']) && { permission: 'The department handles enrolment in this course. Contact it to ask for a place.' }),
      ...(every(['A', 'AP', 'AR1', 'AR2']) && { permission: 'The department has to approve your enrolment request.' }),
      ...(code.startsWith('RSM') && every(['R1', 'R1*']) && { reserved: true }),
      seasons: [...new Set(runs.map((r) => (r.sectionCode === 'S' ? 'winter' : 'fall')))].sort(),
      url: page ? `${CALENDAR}/course/${code.toLowerCase()}` : 'https://ttb.utoronto.ca/', date: runs[0]?.date ?? page.date,
    })
    for (const run of runs) {
      const terms = run.sessions.map((s) => SESSIONS[s])
      for (const s of run.sections) {
        const who = s.cancelInd === 'Y' ? [] : s.instructors.map((i) => person(i, dept(code))).filter(Boolean)
        for (const id of who) for (const t of terms) { const list = (people.get(id).taught[code] ??= []); if (!list.includes(t)) list.push(t) }
        // shortcut: full-year sections are left out because they started in September, add them when a year opens for planning
        if (run.sectionCode !== 'S') continue
        const links = (s.linkedMeetingSections ?? []).map((l) => l.teachMethod + l.sectionNumber)
        const online = s.deliveryModes.every((m) => m.mode === 'ASYNC')
        const rooms = [...new Set(s.meetingTimes.map((m) => m.building?.buildingCode ?? ''))]
        const place = rooms.length === 1 && rooms[0] ? rooms[0].toLowerCase() : undefined
        if (place) places.set(place, s.meetingTimes[0].building.buildingUrl)
        const capped = s.maxEnrolment > 0 && s.maxEnrolment < 9999
        sections.push({
          course: code, code: s.name, ...(who.length && { instructor: who[0] }), ...(who.length > 1 && { also: who.slice(1) }),
          meetings: s.meetingTimes.length ? s.meetingTimes.map((m) => [m.start.day, m.start.millisofday / 60000, m.end.millisofday / 60000]).sort((a, b) => a[0] - b[0] || a[1] - b[1]) : online ? 'async' : 'tba',
          status: s.cancelInd === 'Y' || run.cancelInd === 'Y' ? 'cancelled' : !capped ? 'unknown' : s.currentEnrolment >= s.maxEnrolment ? 'full' : 'open',
          ...(s.cancelInd !== 'Y' && { seats: [s.currentEnrolment, capped ? s.maxEnrolment : 0, s.currentWaitlist] }), ...(place && { place }),
          ...(links.length && !lectures.every((l) => links.includes(l.name)) && { links }),
        })
      }
    }
  }
  // Lectures lead, because a student picks one first and the rest follows.
  const order = (s) => `${s.course}${s.code.startsWith('LEC') ? 0 : 1}${s.code}`
  sections.sort((a, b) => (order(a) < order(b) ? -1 : 1))
  save('uoft-courses', { date: courses.map((c) => c.date).sort().at(-1), courses, instructors: [...people.values()].sort((a, b) => a.id.localeCompare(b.id)),
    sections, places: [...places].sort().map(([id]) => ({ id })) })
  return { courses: courses.length, sections: sections.length, people: people.size }
}

/* New York University */

const SUBJECTS = {
  'arts-science': ['anth', 'biol', 'chem', 'core', 'csci', 'ds', 'econ', 'envst', 'expos', 'fysem', 'hist', 'ling', 'lwsoc', 'math', 'neurl', 'phil', 'phys', 'pol', 'psych', 'soc'].map((s) => `${s}-ua`),
  business: ['acct', 'bpep', 'bspa', 'btep', 'econ', 'finc', 'mgmt', 'mktg', 'mult', 'opmg', 'soim', 'stat', 'tech'].map((s) => `${s}-ub`),
}
const AREA = { 1: 'Quantitative reasoning', 2: 'Physical science', 3: 'Life science', 4: 'Texts and ideas', 5: 'Cultures and contexts', 7: 'Expressive culture' }
// Department courses the bulletin says can replace a core course. Sequences that need two courses are left out.
const REPLACES = {
  'Quantitative reasoning': ['BIOL-UA 42', 'DS-UA 111', 'ECON-UA 18', 'ECON-UA 20', 'ENVST-UA 310', 'LING-UA 6', 'MATH-UA 121', 'MATH-UA 131', 'POL-UA 850', 'PSYCH-UA 10', 'PSYCH-UA 11', 'SOC-UA 302'],
  'Physical science': ['CHEM-UA 125', 'CHEM-UA 129', 'PHYS-UA 11'],
  'Life science': ['ANTH-UA 2', 'ENVST-UA 275'],
}
const NYU_SEASONS = [['fall', /\bfall\b|all terms/i], ['january', /\bjanuary\b/i], ['spring', /\bspring\b|all terms/i], ['summer', /\bsummer\b|all terms/i]]

async function nyu() {
  const courses = []
  for (const [area, subjects] of Object.entries(SUBJECTS)) for (const subject of subjects) {
    const url = `${NYU}/${area}/courses/${subject}/`
    const { body, date } = await get(`nyu/${area}_courses_${subject}.html`, url)
    const dept = text(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(body)[1]).replace(/\s*\(.*\)$/, '')
    for (const block of body.split('<div class="courseblock">').slice(1)) {
      const field = (name) => text(new RegExp(`detail-${name}[^>]*>([\\s\\S]*?)</span>\\s*</div>`).exec(block)?.[1] ?? '').replace(/^[^:]*:\s*/, '')
      const code = text(/detail-code[^>]*>([\s\S]*?)<\/span>/.exec(block)[1])
      const number = Number(code.split(' ')[1])
      const hours = text(/detail-hours_html[^>]*>([\s\S]*?)<\/span>/.exec(block)[1])
      const credits = Number(/^\(([\d.]+) Credits?\)$/.exec(hours)?.[1])
      // Courses at study away sites use numbers from 9000. Variable credit, such as independent study, can't be counted for you.
      if (!(number < 9000) || !(credits > 0)) continue
      const when = text(/detail-typically_offered[^>]*>([\s\S]*?)<\/span>\s*<\/div>/.exec(block)?.[1] ?? '')
      const [about, more] = excerpt(nyuBody(text(/courseblockextra[^>]*>([\s\S]*?)<\/div>/.exec(block)?.[1] ?? '')))
      const prereq = nyuRule(field('prerequisites'))
      const group = code.startsWith('CORE-UA') ? AREA[Math.floor(number / 100)] : Object.keys(REPLACES).find((g) => REPLACES[g].includes(code))
      courses.push({ code, title: text(/detail-title[^>]*>([\s\S]*?)<\/span>/.exec(block)[1]), credits, level: Math.floor(number / 100) * 100, dept, about, more,
        ...(group && { group }), ...(prereq && { prereq }), seasons: NYU_SEASONS.filter(([, r]) => r.test(when)).map(([s]) => s), url, date })
    }
  }
  save('nyu-courses', { date: courses.map((c) => c.date).sort().at(-1), courses: [...by(courses, 'code').values()] })
  return { courses: courses.length }
}

console.log(await uoft(), await nyu())
