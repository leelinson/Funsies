// Rebuilds src/data/*.json from the universities' public pages: node scripts/import-data.mjs <empty folder outside the repo>
// Run scripts/import-supplied.mjs first: other NYU schools have too many courses to carry, so only the ones it says run this spring are read.
// Pages are fetched one at a time and kept in that folder, so a second run is offline. Never commit the folder.
// NYU's class search is left out on purpose: bulletins.nyu.edu/robots.txt disallows /class-search/api.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { nyuConcentrations, nyuProgram, uoftProgram } from './import-programs.mjs'
import { alongside, excerpt, nyuBody, nyuRule, restriction, slug, stated, text, uoftRule } from './import-parse.mjs'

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
/** Other divisions, and the id of the Degree each belongs to. Pathway lists their courses and class times for this winter, not their rules. */
const DIVISIONS = { ERIN: 'mississauga', SCAR: 'scarborough', APSC: 'engineering', ARCLA: 'architecture', MUSIC: 'music', FPEH: 'kinesiology', FIS: 'information' }
const query = (page, division) => ({
  courseCodeAndTitleProps: { courseCode: '', courseTitle: '', courseSectionCode: '', searchCourseDescription: false },
  departmentProps: [], campuses: [], sessions: division === 'ARTSC' ? [...Object.keys(SESSIONS), '20269-20271'] : ['20271'], requirementProps: [], instructor: '', courseLevels: [], deliveryModes: [],
  dayPreferences: [], timePreferences: [], divisions: [division], creditWeights: [], availableSpace: false, waitListable: false, page, pageSize: 20, direction: 'asc',
})
async function timetable() {
  const rows = []
  for (const division of ['ARTSC', ...Object.keys(DIVISIONS)]) for (let page = 1, total = 1, read = 0; read < total; page++) {
    const { body, date } = await get(`ttb/${division === 'ARTSC' ? '' : `${division}-`}${page}.json`, TTB, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(query(page, division)) })
    const found = JSON.parse(body).payload.pageableCourse
    if (!found.courses.length) break
    total = found.total
    read += found.courses.length
    rows.push(...found.courses.map((c) => ({ ...c, date, ...(DIVISIONS[division] && { school: DIVISIONS[division] }) })))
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

// Every distinct wording was compared with its rule by hand on 2026-12-29. These have two readings, or one the parser gets wrong, so they stay as words.
const AS_WORDS = new Set(('BCH472Y1 BCH473Y1 CSC384H1 CTA299Y1 CSB334H1 MATA22H3 MUN202H1 ITA250Y1 PHY132H1 ECE381H1 ECE361H1 ECE463H1 ECO368H1 EAS214H1 ENV337H1 RSM430H1 RSM433H1 RSM437H1 PSY440H5 PSL480H1 PSL310H1 PSY319H5 PSY329H5 PSY379H5 '
  + 'MA-UY_2034 ECON-UH_3010 ME-UY_3313 PORT-UA_100 PORT-UA_400').split(' ').map((c) => c.replace('_', ' ')))
/** No rule and no `noPrereq` means nobody knows, and the app says so. */
const requires = (rule, said) => (rule ? { prereq: rule } : said && said !== 'none' ? { prereq: said } : { noPrereq: true })
const codes = (r) => ('course' in r ? [r.course] : 'manual' in r ? [] : (r.all ?? r.any).flatMap(codes))

const GROUPS = [, 'Creative and cultural representations', 'Thought, belief and behaviour', 'Society and its institutions', 'Living things and their environment', 'Physical and mathematical universes']

async function uoft() {
  const [rows, pages] = [await timetable(), await calendar()]
  // Codes that end in 3 or 5 are taught at Scarborough and Mississauga, whoever else lists them.
  const home = rows.filter((r) => !r.school && /[01]$/.test(r.code))
  const own = new Set(home.map((r) => r.code))
  const [offered, listed] = [Map.groupBy([...home, ...rows.filter((r) => r.school && !own.has(r.code))], (r) => r.code), by(pages, 'code')]
  const keep = new Set([...offered.keys(), ...[...listed.keys()].filter((c) => /[01]$/.test(c))])

  // The 15-credit limit counts each three-letter code, so a department with several codes gets one name per code.
  const names = new Map([...offered].filter(([, [r]]) => !r.school).map(([c, [r]]) => [c.slice(0, 3), r.department.name.replace(/^(Department|Dept\.?) of (the )?/i, '')]))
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
  const yearLong = []
  const places = new Map()
  for (const code of [...keep].sort()) {
    const runs = offered.get(code) ?? []
    const page = listed.get(code)
    // Another division can teach a course that the Arts & Science calendar lists as its own.
    const school = page ? undefined : runs[0]?.school
    const info = runs[0]?.cmCourseInfo ?? {}
    const breadth = [...(page?.breadth || (info.breadthRequirements ?? []).join(', ')).matchAll(/\((\d)\)/g)].map((m) => +m[1])
    const own = runs.flatMap((r) => r.sections)
    const lectures = own.filter((s) => s.teachMethod === 'LEC')
    const every = (codes) => lectures.length > 0 && lectures.every((s) => codes.includes(s.enrolmentInd))
    const [before, along] = [page?.prereq || text(info.prerequisitesText ?? ''), page?.coreq || text(info.corequisitesText ?? '')]
    const prereq = AS_WORDS.has(code) ? { manual: [before, along && `Taken before or at the same time: ${along}`].filter(Boolean).join('. ') } : uoftRule(before, along)
    // Some pages list a course among its own corequisites.
    if (prereq?.all) prereq.all = prereq.all.filter((r) => r.course !== code)
    // A calendar page or timetable record with an empty prerequisite field names none, unless its description does.
    const said = prereq ? undefined : stated(page?.body || text(info.description ?? ''))
    const exclusions = (page?.exclusion || text(info.exclusionsText ?? '')).match(/\b[A-Z]{3}[A-Z\d]\d{2}[HY]\d\b/g)?.filter((c) => c !== code)
    const [about, more] = excerpt(page?.body || text(info.description ?? ''))
    courses.push({
      code, title: page?.title ?? runs[0].name, credits: code[6] === 'Y' ? 1 : 0.5, level: (/\d/.test(code[3]) ? +code[3] : code.charCodeAt(3) - 64) * 100, dept: school ? '' : dept(code), ...(school && { school }), about, more,
      // shortcut: a course in two breadth categories is filed under the first, allow several when the audit can split credit
      ...(!school && breadth.length && { group: GROUPS[breadth[0]] }),
      ...requires(prereq, said), ...(exclusions?.length && { exclusions: [...new Set(exclusions)] }),
      ...(every(['E']) && { permission: 'The department handles enrolment in this course. Contact it to ask for a place.' }),
      ...(every(['A', 'AP', 'AR1', 'AR2']) && { permission: 'The department has to approve your enrolment request.' }),
      ...(code.startsWith('RSM') && every(['R1', 'R1*']) && { reserved: true }),
      seasons: [...new Set(runs.map((r) => (r.sectionCode === 'S' ? 'winter' : 'fall')))].sort(),
      // The calendar has a page for every code, so its address is only stored when there is none.
      ...(!page && { url: 'https://ttb.utoronto.ca/' }), date: runs[0]?.date ?? page.date,
    })
    for (const run of runs) {
      const terms = run.sessions.map((s) => SESSIONS[s])
      for (const s of run.sections) {
        const who = s.cancelInd === 'Y' ? [] : s.instructors.map((i) => person(i, school ? `@${school}` : dept(code))).filter(Boolean)
        for (const id of who) for (const t of terms) { const list = (people.get(id).taught[code] ??= []); if (!list.includes(t)) list.push(t) }
        // Full-year sections began in September. Their second half is kept apart, for students already in one.
        if (run.sectionCode === 'Y') {
          const half = s.meetingTimes.filter((m) => m.sessionCode === '20271').map((m) => [m.start.day, m.start.millisofday / 60000, m.end.millisofday / 60000]).sort((a, b) => a[0] - b[0] || a[1] - b[1])
          if (half.length && s.cancelInd !== 'Y' && run.cancelInd !== 'Y') yearLong.push({ course: code, code: s.name, meetings: half, status: 'unknown' })
        }
        if (run.sectionCode !== 'S') continue
        const links = (s.linkedMeetingSections ?? []).map((l) => l.teachMethod + l.sectionNumber)
        const online = s.deliveryModes.every((m) => m.mode === 'ASYNC')
        const rooms = [...new Set(s.meetingTimes.map((m) => m.building?.buildingCode ?? ''))]
        // Campuses reuse each other's building codes.
        const place = rooms.length === 1 && rooms[0] ? `${rooms[0].toLowerCase()}${/^(miss|scar)/.test(school) ? `-${school}` : ''}` : undefined
        if (place) places.set(place, s.meetingTimes[0].building.buildingUrl)
        const capped = s.maxEnrolment > 0 && s.maxEnrolment < 9999
        sections.push({
          course: code, code: s.name, ...(who.length && { instructor: who[0] }), ...(who.length > 1 && { also: who.slice(1) }),
          meetings: s.meetingTimes.length ? s.meetingTimes.map((m) => [m.start.day, m.start.millisofday / 60000, m.end.millisofday / 60000, ...({ /* Alternating weeks, counted from the week term starts. */ FIRST_AND_THIRD_WEEK: [1], SECOND_AND_FOURTH_WEEK: [2] }[m.repetitionTime] ?? [])]).sort((a, b) => a[0] - b[0] || a[1] - b[1]) : online ? 'async' : 'tba',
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
    sections, yearLong, places: [...places].sort().map(([id]) => ({ id })) })
  // "Philosophy courses" has to find PHL. A department with several codes gets all of them.
  const subjects = [...Map.groupBy(names, ([, n]) => n)].map(([n, codes]) => [n, codes.map(([p]) => p)])
  return { courses: courses.length, sections: sections.length, yearLong: yearLong.length, people: people.size, programs: await uoftPrograms(courses.filter((c) => !c.school), subjects) }
}

/** Lists such as "any 300-level ECO course" repeat across programs, so each is stored once and pointed to by number. */
function savePrograms(name, courses, programs) {
  const known = by(courses, 'code')
  const lists = new Map()
  const seen = new Set()
  const out = programs.map((p) => ({ ...p, requirements: p.requirements.map(({ codes, need, ...r }) => {
    const own = codes?.split(',').filter((c) => known.has(c)) ?? []
    // Too few of the listed courses exist this year to reach the amount, so a check could never pass.
    const taken = own.filter((c, i) => !own.slice(0, i).some((x) => known.get(x).exclusions?.includes(c) && known.get(c).exclusions?.includes(x)))
    if (taken.reduce((t, c) => t + known.get(c).credits, 0) < need || !own.length) { if (need) p.partial = true; return r }
    const list = own.join(',')
    if (!lists.has(list)) lists.set(list, lists.size)
    return { ...r, need, list: lists.get(list) }
  }) }))
  out.forEach((p, i) => { if (programs[i].partial) p.partial = true })
  for (const p of out) { if (seen.has(p.id)) throw new Error(`Two programs called ${p.id}`); seen.add(p.id) }
  save(name, { lists: [...lists.keys()], programs: out })
  const count = (test) => out.filter(test).length
  return { programs: out.length, everyCredit: count((p) => !p.partial), noWording: count((p) => p.requirements.every((r) => r.need)), wordsOnly: count((p) => p.requirements.every((r) => !r.need)) }
}

const KINDS = { SPE: 'specialist', MAJ: 'major', MIN: 'minor', FOC: 'focus', CER: 'certificate' }
async function uoftPrograms(courses, subjects) {
  const known = new Map(courses.map((c) => [c.code, c.credits]))
  const out = []
  for (let page = 0, last = 0; page <= last; page++) {
    const { body, date } = await get(`prog/${page}.html`, `${CALENDAR}/search-programs?page=${page}`)
    last = Math.max(last, ...[...body.matchAll(/[?&;]page=(\d+)/g)].map((m) => +m[1]))
    for (const block of body.split('<h3 class="js-views-accordion-group-header">').slice(1)) {
      const [, title, code] = /^(.+?) - (AS[A-Z]{3}\d{4}[A-Z]?)$/.exec(text(block.split('</h3>')[0])) ?? []
      const rules = /field-completion-requirements">Completion[\s\S]*?<\/strong><div class="field-content">([\s\S]*?)<\/div><\/div>/.exec(block)?.[1]
      if (!code || !rules || out.some((p) => p.code === code)) continue
      const kind = KINDS[code.slice(2, 5)]
      const bare = title.replace(/\s*\((?:Arts|Science) Program\)|\s*\(BCom\)/g, '').replace(/^(Specialist|Major|Minor) in (.+)$/, '$2 $1').replace(/ (Specialist|Major|Minor)\b/, (m) => m.toLowerCase())
      const name = new RegExp(kind, 'i').test(bare) ? bare : `${bare} ${kind}`
      // Some focuses carry the code of the major or specialist they belong to.
      out.push({ id: code.toLowerCase(), code, name, science: /Science Program/.test(title), kind: / Focus in /.test(title) ? 'focus' : kind, schools: /BCom/.test(title) ? 'commerce' : kind === 'specialist' ? 'arts' : 'both', url: `${CALENDAR}/program/${code.toLowerCase()}`, date, ...((r) => ({ requirements: r.requirements, ...(r.partial && { partial: true }) }))(uoftProgram(rules, known, subjects, title)) })
    }
  }
  const names = Map.groupBy(out, (p) => p.name)
  return savePrograms('uoft-programs', courses, out.map(({ code, science, ...p }) => ({ ...p, name: names.get(p.name).length > 1 ? `${p.name}, ${names.get(p.name).filter((x) => x.science === science).length > 1 ? code : science ? 'science' : 'arts'}` : p.name })))
}

/* New York University */

/** Every page the bulletin lists under a heading such as arts-science/courses. */
async function pages(area, what) {
  const { body } = await get(`nyu/${area}_${what}.html`, `${NYU}/${area}/${what}/`)
  return [...new Set([...body.matchAll(new RegExp(`href="/undergraduate/${area}/${what}/([a-z0-9-]+)/"`, 'g'))].map((m) => m[1]))].sort()
}
const supplied = JSON.parse(readFileSync(new URL('../src/data/supplied.json', import.meta.url), 'utf8'))
const running = by(supplied.courses, 'code')
const OTHER_AREAS = ['arts', 'engineering', 'culture-education-human-development', 'individualized-study', 'liberal-studies', 'nursing', 'professional-studies', 'public-service', 'social-work', 'global-public-health', 'dentistry', 'abu-dhabi']
const AREA = { 1: 'Quantitative reasoning', 2: 'Physical science', 3: 'Life science', 4: 'Texts and ideas', 5: 'Cultures and contexts', 7: 'Expressive culture' }
// Department courses the bulletin says can replace a core course. Sequences that need two courses are left out.
const REPLACES = {
  'Quantitative reasoning': ['BIOL-UA 42', 'DS-UA 111', 'ECON-UA 18', 'ECON-UA 20', 'ENVST-UA 310', 'LING-UA 6', 'MATH-UA 121', 'MATH-UA 131', 'POL-UA 850', 'PSYCH-UA 10', 'PSYCH-UA 11', 'SOC-UA 302'],
  'Physical science': ['CHEM-UA 125', 'CHEM-UA 129', 'PHYS-UA 11'],
  'Life science': ['ANTH-UA 2', 'ENVST-UA 275'],
}
const NYU_SEASONS = [['fall', /\bfall\b|all terms/i], ['january', /\bjanuary\b/i], ['spring', /\bspring\b|all terms/i], ['summer', /\bsummer\b|all terms/i]]

const CS = 'https://cs.nyu.edu/dynamic/courses/schedule/?semester=spring_2027&level=UA'
const JOURNALISM = 'https://journalism.nyu.edu/about-us/courses/2027-spring/'
const SUSTAINABLE = 'https://www.stern.nyu.edu/experience-stern/about/departments-centers-initiatives/centers-of-research/center-sustainable-business/news-events/csb-insights/spring-2027-undergraduate-courses-sustainable-business-0'
/**
 * The NYU pages found that publish Spring 2027 undergraduate class times and answer automated readers. NYU's own class search
 * is off limits and as.nyu.edu and cas.nyu.edu refuse them, so those are not read. math.nyu.edu has no MATH-UA rows for spring yet.
 */
async function nyuSections(known) {
  const [cs, journalism, stern] = [await get('nyu/cs-schedule-spring-2027.html', CS), await get('nyu/journalism-spring-2027.html', JOURNALISM), await get('nyu/stern-sustainable-spring-2027.html', SUSTAINABLE)]
  const people = new Map()
  const places = new Map()
  const rows = [
    ...[...cs.body.matchAll(/<li class="row"\s+id="csci-ua(\d+)-(\d+)">([\s\S]*?)<\/li>/g)].map(([, n, number, block]) => {
      const [title, who, time, room] = [...block.matchAll(/<span class="col-xs-12 col-sm-[23]"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => text(m[1]))
      return { course: `CSCI-UA ${Number(n)}`, number, title, who, time, room, dept: 'Computer Science' }
    }),
    ...[...journalism.body.matchAll(/textcolor--black">([\s\S]*?)<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>\s*<\/span>\s*<span[^>]*>\s*<span[^>]*>([\s\S]*?)<\/span>\s*<span[^>]*><strong>JOUR-UA (\d+)\.(\d+)/g)].map(([, title, who, time, n, number]) =>
      ({ course: `JOUR-UA ${n}`, number, title: text(title), who: text(who).replace(/^Dr\. /, ''), time: text(time), dept: 'Journalism' })),
    // This list gives surnames only, which is not enough to say who somebody is.
    ...[...stern.body.replace(/<\/p>/g, '\n').replace(/<[^>]+>/g, '').matchAll(/([A-Z]{4}-UB)\.(\d+)\.(\d{3}): (.*)\n+[^|\n]*\|([^|\n]*)/g)].map(([, subject, n, number, title, time]) =>
      ({ course: `${subject} ${n}`, number, title: text(title), who: 'STAFF', time: text(time) })),
  ].filter((r) => known.has(r.course) && (r.time !== '-' || r.who === 'CANCELLED'))
    // An unstaffed extra meeting that is not called a recitation can't be told from a lecture, so it is left to Albert.
    .filter((r) => r.who !== 'STAFF' || !r.course.startsWith('CSCI') || /recitation/i.test(r.title))
  const sections = rows.map((r) => {
    const comp = /recitation/i.test(r.title) ? 'RCT' : 'LEC'
    const [, words, h1, m1 = 0, first, h2, m2 = 0, half] = /^([A-Z ,]+)\|? ?(\d+)(?::(\d\d))? ?(?:([AP])M)? ?[-\u2013] ?(\d+)(?::(\d\d))? ?([AP])M$/i.exec(r.time) ?? []
    const days = words?.replace(/Mon|Tues?|Wed|Thur?s?|Fri/g, (d) => (d.startsWith('Th') ? 'R' : d[0])).replace(/[ ,]/g, '')
    if (!/^[MTWRF]+$/.test(days ?? '') && r.time && r.time !== '-' && r.time !== 'Asynchronous') throw new Error(`Unread time "${r.time}" for ${r.course}`)
    const end = (h2 % 12 + (/p/i.test(half) ? 12 : 0)) * 60 + +m2
    // Often only the end says am or pm. Then the start is the latest reading before it.
    const start = first ? (h1 % 12 + (/p/i.test(first) ? 12 : 0)) * 60 + +m1 : [(h1 % 12 + 12) * 60 + +m1, (h1 % 12) * 60 + +m1].find((t) => t < end)
    const named = !/^(STAFF|TBA|CANCELLED)$/.test(r.who)
    if (named) {
      const person = people.get(r.who) ?? { id: slug(r.who), name: r.who, title: '', dept: r.dept, taught: {} }
      person.taught[r.course] = ['Spring 2027']
      people.set(r.who, person)
    }
    const building = !/^online$/i.test(r.room ?? '') && r.room?.replace(/\s+\S+$/, '')
    const place = building ? slug(building) : undefined
    if (place) places.set(place, building)
    const topics = new Set(rows.filter((x) => x.course === r.course && !/recitation/i.test(x.title)).map((x) => x.title))
    return { course: r.course, code: `${comp} ${r.number}`, ...(topics.size > 1 && comp === 'LEC' && { topic: r.title.replace(/^[^:]*:\s*/, '').replace(/ \([^)]*track\)$/, '') }), ...(named && { instructor: slug(r.who) }),
      meetings: days ? [...days].map((d) => [' MTWRF'.indexOf(d), start, end]) : r.time === 'Asynchronous' ? 'async' : 'tba', status: r.who === 'CANCELLED' ? 'cancelled' : 'unknown', ...(place && { place }) }
  })
  // Recitations share their lecture's tens: 011 to 013 go with 010. The app must not offer 013 with 020.
  const tens = (code) => code.slice(4, 6)
  for (const s of sections) {
    const others = sections.filter((o) => o.course === s.course && o.code.slice(0, 3) !== s.code.slice(0, 3))
    const mates = others.filter((o) => tens(o.code) === tens(s.code))
    if (mates.length && mates.length < others.length) s.links = mates.map((o) => o.code)
  }
  const order = (s) => `${s.course.padEnd(12)}${s.code.startsWith('LEC') ? 0 : 1}${s.code}`
  return { sections: sections.sort((a, b) => (order(a) < order(b) ? -1 : 1)), instructors: [...people.values()].sort((a, b) => a.id.localeCompare(b.id)), places: [...places].sort().map(([id, name]) => ({ id, name })), sectionsDate: cs.date }
}

const GRADUATE = 'https://ais.stern.nyu.edu/aismw/get_course_schedule/1274'
/** Stern's graduate courses, for their times only. Sections on an alternate schedule meet on listed dates, which the model can't hold. */
async function sternGraduate() {
  const { body, date } = await get('nyu/stern-graduate-spring-2027.html', GRADUATE)
  const courses = []
  const sections = []
  let left = 0
  for (const [dept, ...blocks] of body.split(/<h2[^>]*>/).slice(1).map((part) => [text(part.split('</h2>')[0]), ...part.split('<ul class="courses">').slice(1)])) for (const block of blocks) {
    const [, id, name] = /_crsdesc'\);">([A-Z0-9]+-GB\.\d+)<\/a>([^<]*)/.exec(block) ?? []
    if (!id) continue
    const code = id.replace('.', ' ')
    const [, title, credits = 0] = /^(.*?)(?: \(([\d.]*)\))?$/.exec(text(name))
    const rows = [...block.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => ({ closed: m[1].includes('closed/waitlisted'), cancelled: /alt="[^"]*cancel/i.test(m[1]), cells: [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => text(c[1])) })).filter((r) => r.cells.length === 7)
    const own = rows.flatMap(({ closed, cancelled, cells: [number, , time, dates, who] }) => {
      const [, days, h1, m1, a, h2, m2, b] = /^((?:[MTWRF]|Sa|Su)+) (\d+):(\d\d) ([ap])m - (\d+):(\d\d) ([ap])m$/.exec(time) ?? []
      const [, from, to] = /^(\d\d\/\d\d)-(\d\d\/\d\d)$/.exec(dates) ?? []
      if (cancelled || !days || !from) { left++; return [] }
      const at = (h, m, half) => (h % 12 + (half === 'p' ? 12 : 0)) * 60 + +m
      const iso = (d) => `2027-${d.replace('/', '-')}`
      const teacher = who.split('/').map((n) => n.trim().replace(/^(.+),(\w+)$/, '$2. $1')).filter((n) => n && !/Instructor/.test(n)).join(', ')
      return [{ course: code, comp: 'CLASS', code: number, ...(teacher && { teacher }), from: iso(from), to: iso(to), status: closed ? 'full' : 'unknown',
        meetings: days.match(/Sa|Su|[MTWRF]/g).map((d) => [['', 'M', 'T', 'W', 'R', 'F', 'Sa', 'Su'].indexOf(d), at(h1, m1, a), at(h2, m2, b)]) }]
    })
    if (!own.length) continue
    const [about, more] = excerpt(text(/Course Description:<\/b>([\s\S]*?)<\/div>/.exec(block)?.[1] ?? ''))
    courses.push({ code, title, credits: +credits, level: Math.floor(+code.split(' ')[1] / 1000) * 1000, dept: `${dept} (graduate)`, about, more, graduate: true, seasons: ['spring'], url: GRADUATE, date })
    sections.push(...own)
  }
  console.log(`  Stern graduate: ${courses.length} courses, ${sections.length} sections, ${left} without one weekly time left out`)
  return { courses, sections }
}

/** Some schools number their courses in thousands. */
const level = (number) => { const size = number < 1000 ? 100 : 1000; return Math.floor((number || 0) / size) * size }

async function nyu() {
  const courses = []
  const names = []
  for (const area of ['arts-science', 'business', ...OTHER_AREAS]) for (const subject of await pages(area, 'courses')) {
    const away = OTHER_AREAS.includes(area)
    const url = `${NYU}/${area}/courses/${subject}/`
    const { body, date } = await get(`nyu/${area}_courses_${subject}.html`, url)
    const dept = text(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(body)[1]).replace(/\s*\(.*\)$/, '')
    if (!away) names.push([dept, subject.toUpperCase()])
    for (const block of body.split('<div class="courseblock">').slice(1)) {
      const field = (name) => text(new RegExp(`detail-${name}[^>]*>([\\s\\S]*?)</span>\\s*</div>`).exec(block)?.[1] ?? '').replace(/^[^:]*:\s*/, '')
      const code = text(/detail-code[^>]*>([\s\S]*?)<\/span>/.exec(block)[1])
      const number = parseInt(code.split(' ')[1])
      const hours = text(/detail-hours_html[^>]*>([\s\S]*?)<\/span>/.exec(block)[1])
      const credits = Number(/^\(([\d.]+) Credits?\)$/.exec(hours)?.[1] ?? 0)
      const runs = running.get(code)
      // Courses at study away sites use numbers from 9000. Variable credit, such as independent study, can't be counted for you, so it is only here when it has class times.
      if (away || !(credits > 0)) { if (!runs) continue } else if (!(number < 9000)) continue
      const when = text(/detail-typically_offered[^>]*>([\s\S]*?)<\/span>\s*<\/div>/.exec(block)?.[1] ?? '')
      const [about, more] = excerpt(nyuBody(text(/courseblockextra[^>]*>([\s\S]*?)<\/div>/.exec(block)?.[1] ?? '')))
      const words = text(/courseblockextra[^>]*>([\s\S]*?)<\/div>/.exec(block)?.[1] ?? '')
      const said = stated(words)
      const along = field('corequisites') && alongside(field('corequisites'))
      const parts = AS_WORDS.has(code) || /\bexcept\b/i.test(field('prerequisites')) ? [{ manual: field('prerequisites') }] : [nyuRule(field('prerequisites')) ?? (said !== 'none' && said), along].filter(Boolean)
      // The page can disagree with itself. Then neither version is used to say a student may take the course.
      const extra = field('prerequisites') && said && said !== 'none' ? codes(said).filter((c) => !field('prerequisites').includes(c)) : []
      if (extra.length) parts.push({ manual: `The course description also names ${extra.join(', ')}. Check the official page.` })
      const prereq = parts.length > 1 ? { all: parts.flatMap((p) => p.all ?? [p]) } : parts[0]
      const barred = field('antirequisites').match(/\b[A-Z]{2,6}\d?-[A-Z]{2,3} \d{1,4}\b/g)?.filter((c) => c !== code)
      const limit = restriction(words)
      // A workshop that can be repeated names itself, which says nothing to someone who hasn't taken it.
      if (prereq?.any) prereq.any = prereq.any.filter((r) => r.course !== code)
      const group = code.startsWith('CORE-UA') ? AREA[Math.floor(number / 100)] : Object.keys(REPLACES).find((g) => REPLACES[g].includes(code))
      courses.push({ code, title: text(/detail-title[^>]*>([\s\S]*?)<\/span>/.exec(block)[1]), credits, level: level(number), dept: away ? '' : dept, ...(away && { school: runs.school ?? 'other' }), about, more,
        ...(group && { group }), ...requires(prereq, said), ...(barred?.length && { exclusions: [...new Set(barred)] }), ...(limit && { restriction: limit }), seasons: NYU_SEASONS.filter(([, r]) => r.test(when)).map(([s]) => s), url, date })
    }
  }
  // The bulletin leaves out some courses that run. Only their name is known, so their credits stay at zero and the app says so.
  const has = new Set(courses.map((c) => c.code))
  const depts = new Map(names.map(([dept, subject]) => [subject, dept]))
  for (const { code, title, school } of supplied.courses) if (!has.has(code)) {
    const [subject, number] = code.split(' ')
    courses.push({ code, title, credits: 0, level: level(parseInt(number)), dept: school ? '' : depts.get(subject) ?? subject, ...(school && { school }), about: '', seasons: [], url: 'https://bulletins.nyu.edu/class-search/', date: supplied.date })
  }
  for (const c of courses) if (c.prereq?.course === c.code) { delete c.prereq; c.noPrereq = true }
  const timed = await nyuSections(by(courses, 'code'))
  // A course on the schedule runs that term, whatever the bulletin says is usual.
  for (const c of courses) if (!c.seasons.includes('spring') && (running.has(c.code) || timed.sections.some((s) => s.course === c.code && s.status !== 'cancelled'))) c.seasons.push('spring')
  const graduate = await sternGraduate()
  save('nyu-courses', { date: courses.map((c) => c.date).sort().at(-1), courses: [...by([...courses, ...graduate.courses], 'code').values()], ...timed, sections: [...timed.sections, ...graduate.sections] })
  return { courses: courses.length, sections: timed.sections.length, people: timed.instructors.length, programs: await nyuPrograms([...by(courses.filter((c) => !c.school && c.credits), 'code').values()], names) }
}

async function nyuPrograms(courses, subjects) {
  const known = new Map(courses.map((c) => [c.code, c.credits]))
  const out = []
  for (const area of ['arts-science', 'business']) for (const page of await pages(area, 'programs')) {
    const url = `${NYU}/${area}/programs/${page}/`
    const { body, date } = await get(`nyu/${area}_programs_${page}.html`, url)
    const title = text(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(body)[1])
    if (page === 'business-bs') {
      for (const c of nyuConcentrations(body, known, subjects)) out.push({ id: `${slug(c.heading)}-concentration`, name: `${c.heading} concentration`, kind: 'concentration', schools: 'business', url, date, requirements: c.requirements })
      continue
    }
    const kind = /\(Minor\)/i.test(title) ? 'minor' : /-(ba|bs)$/.test(page) && !/bs-bs$/.test(page) && area === 'arts-science' ? 'major' : 'dual'
    const degree = /\((B[AS])\)/.exec(title)?.[1]
    const twin = kind === 'major' && degree === 'BS' && existsSync(join(RAW, `nyu/${area}_programs_${page.replace(/bs$/, 'ba')}.html`))
    const name = kind === 'dual' ? title : `${title.replace(/\s*\((?:Minor|B[AS]|for Students in Stern)\)/gi, '')} ${kind}${twin ? ' (BS)' : ''}`
    const found = nyuProgram(body, known, subjects)
    for (const t of found) {
      const track = found.length > 1 && t.heading !== 'Program Requirements' ? t.heading.replace(/^.*\| /, '') : ''
      const id = slug(track ? `${page} ${track}` : page)
      out.push({ id: out.some((p) => p.id === id) ? `${id}-${area}` : id, name: track ? `${name}, ${track}` : name, kind,
        schools: page === 'business-studies-minor' ? 'arts' : kind === 'dual' ? (area === 'business' ? 'business' : 'arts') : /for Students in Stern/i.test(title) ? 'business' : 'both', url, date, requirements: t.requirements, ...(t.partial && { partial: true }) })
    }
  }
  return savePrograms('nyu-programs', courses, out)
}

console.log(await uoft(), await nyu())
