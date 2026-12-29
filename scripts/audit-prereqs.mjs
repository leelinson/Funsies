// Compares the prerequisites in src/data with an earlier copy, one row per course.
// Run: node scripts/audit-prereqs.mjs <folder with the earlier *-courses.json> <output folder>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [before, out] = process.argv.slice(2)
if (!before || !out) throw new Error('Usage: audit-prereqs.mjs <folder with the earlier *-courses.json> <output folder>')
const COLUMNS = ['university_id', 'campus_id', 'academic_unit', 'course_code', 'catalog_year', 'term', 'existing_rule', 'proposed_rule', 'prerequisite_status', 'discrepancy_type', 'source_url', 'source_version', 'checked_at', 'reviewer', 'resolution', 'affected_plan_count']
const TERMS = { nyu: 'Spring 2027', uoft: 'Fall 2026 and Winter 2027', purdue: 'Spring 2027' }
const read = (dir, id) => JSON.parse(readFileSync(join(dir, `${id}-courses.json`), 'utf8')).courses
const words = (rule) => JSON.stringify(rule).includes('"manual"')
const CAMPUS = { 1: 'St. George', 0: 'St. George', 3: 'Scarborough', 5: 'Mississauga' }
const cell = (v) => (/[",\n]/.test(v) ? `"${String(v).replaceAll('"', '""')}"` : v)

function status({ prereq, noPrereq }) {
  if (!prereq) return noPrereq ? 'NONE_LISTED' : 'UNVERIFIED'
  if (JSON.stringify(prereq).includes('The course description also names')) return 'SOURCE_CONFLICT'
  return prereq.manual ? 'WORDING_ONLY' : words(prereq) ? 'VERIFIED_IN_PART' : 'VERIFIED_HAS_PREREQUISITES'
}

const rows = []
for (const id of Object.keys(TERMS)) {
  const added = !existsSync(join(before, `${id}-courses.json`))
  const old = new Map((added ? [] : read(before, id)).map((c) => [c.code, c]))
  for (const c of read('src/data', id)) {
    const [was, now] = [old.get(c.code)?.prereq, c.prereq].map((r) => (r ? JSON.stringify(r) : ''))
    const state = status(c)
    rows.push([id, id === 'purdue' ? 'West Lafayette' : id === 'uoft' ? CAMPUS[c.code.at(-1)] : c.school === 'shanghai' ? 'Shanghai' : c.school === 'abu-dhabi' ? 'Abu Dhabi' : 'New York', c.dept || c.school, c.code, '2026-27', TERMS[id], was, now, state,
      was === now ? (state === 'UNVERIFIED' ? 'no official text found' : '') : added ? 'new university' : !was ? 'missed before' : 'read more precisely', c.url ?? (id === 'purdue' ? 'https://apps.mypurdue.purdue.edu/StudentRegistrationSsb/ssb/term/termSelection?mode=search' : 'https://artsci.calendar.utoronto.ca/'), '2026-27', c.date, '', was === now ? (state === 'UNVERIFIED' ? 'shown as not verified' : 'unchanged') : added ? 'added' : 'corrected', ''])
  }
}
const count = (list, at) => list.reduce((n, r) => ({ ...n, [r[at]]: (n[r[at]] ?? 0) + 1 }), {})
const summary = Object.fromEntries(Object.keys(TERMS).map((id) => {
  const own = rows.filter((r) => r[0] === id)
  return [id, { courses: own.length, status: count(own, 8), discrepancy: count(own.filter((r) => r[9]), 9),
    units: Object.fromEntries([...Map.groupBy(own, (r) => r[2])].sort().map(([unit, list]) => [unit, { courses: list.length, ...count(list, 8) }])) }]
}))
mkdirSync(out, { recursive: true })
writeFileSync(join(out, 'prerequisite-audit.csv'), [COLUMNS, ...rows].map((r) => r.map(cell).join(',')).join('\n') + '\n')
writeFileSync(join(out, 'prerequisite-audit.json'), JSON.stringify(summary, null, 1))
for (const [id, { units, ...s }] of Object.entries(summary)) console.log(id, s, `${Object.keys(units).length} units`)
