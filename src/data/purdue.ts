import type { Attempt, Degree, Program, Requirement, Term, University } from '../domain/types'
import { courses as read, listed, rules, sections, type Raw } from './load'
import data from './purdue-courses.json' with { type: 'json' }
import { programs } from './purdue-programs'

// Courses come from scripts/import-purdue.mjs: undergraduate courses on the West Lafayette campus. Indianapolis runs its own sections, so none of it is here.
const raw = data as unknown as Raw & { cores: Record<string, string[]>; majors: { name: string; school: string; url: string }[] }
const SCIENCE = 'purdue-science'
const SEARCH = 'https://apps.mypurdue.purdue.edu/StudentRegistrationSsb/ssb/term/termSelection?mode=search'

const NAMES: Record<string, string> = {
  agriculture: 'College of Agriculture', business: 'Daniels School of Business', education: 'College of Education', engineering: 'College of Engineering', exploratory: 'Exploratory Studies', health: 'College of Health and Human Sciences',
  'liberal-arts': 'College of Liberal Arts', pharmacy: 'College of Pharmacy', polytechnic: 'Polytechnic Institute', veterinary: 'College of Veterinary Medicine',
}
const others = listed('purdue', NAMES)
// Every college's courses are open to every student unless `restriction` says otherwise, so none is marked as another school's.
const courses = read(raw, () => SCIENCE, () => SEARCH, others)
const { need, manual, codes } = rules(courses)

const core = (name: string, amount: number, text: string): Requirement =>
  ({ id: `core-${name.toLowerCase().replace(/[ ,]+/g, '-')}`, label: name, kind: 'credits', need: amount, match: { codes: raw.cores[name] }, shared: true, text: `University Core. ${text} A course can cover more than one outcome.` })

const degrees: Degree[] = [
  {
    id: SCIENCE, name: 'Bachelor of Science', school: 'College of Science',
    requirements: [
      { id: 'total', label: 'Total credits', kind: 'credits', need: 120, match: {}, shared: true, text: '120 credits to finish the degree.' },
      core('Written communication', 3, 'One approved writing course, such as ENGL 10600 or SCLA 10100.'), core('Oral communication', 3, 'One approved speaking course, such as COM 11400 or COM 21700.'),
      core('Information literacy', 3, 'One approved course. Many writing courses count for this too.'), core('Quantitative reasoning', 3, 'One approved course. Calculus counts.'),
      core('Science', 6, 'Two approved science courses.'), core('Science, technology and society', 1, 'One approved course.'),
      core('Humanities', 3, 'One approved course.'), core('Behavioral and social science', 3, 'One approved course.'),
      { id: 'upper', label: 'Upper-level credits at Purdue', kind: 'credits', need: 32, match: { minLevel: 30000 }, shared: true, text: 'At least 32 credits numbered 30000 or higher, taken at a Purdue campus.' },
      manual('language', 'Foreign language and culture', 'Up to 9 credits, depending on the language you studied before and the courses you choose.'),
      manual('science-core', 'College of Science core', 'Technical writing and presentation, laboratory science, great issues, statistics, computing and a teamwork experience. Your major decides which courses count, so check myPurduePlan.'),
      manual('civics', 'Civics literacy', 'Purdue asks every undergraduate to complete its civics literacy proficiency, which carries no credit of its own.'),
      manual('ai', 'AI working competency', 'Purdue marks courses for a new AI working competency. Ask your advisor if it applies to the year you started.'),
      manual('gpa', 'Minimum GPA', 'A cumulative GPA of at least 2.0. Pathway does not calculate this, so check myPurduePlan.'),
    ],
    combinations: [{ label: 'One major', kinds: { major: 1 } }, { label: 'Two majors', kinds: { major: 2 } }],
    limits: [],
  },
  ...others,
]

const listing: Program[] = raw.majors.flatMap(({ name, school, url }) => {
  const id = Object.keys(NAMES).find((k) => NAMES[k].toLowerCase().includes(k === 'health' ? 'health' : k.replace('-', ' ')) && new RegExp(k.split('-')[0], 'i').test(school))
  if (!id) return []
  return [{
    id: `purdue-${id}-${url.split('/').filter(Boolean).at(-1)}`, name: `${name} major`, kind: 'major', schools: [`purdue-${id}`], partial: true, source: { url, date: raw.date },
    requirements: [{ id: 'official', label: 'Program requirements', kind: 'manual', text: 'Pathway lists this program but does not check it. Read what it needs on its official page.' }],
  } satisfies Program]
})

const creditsOf = new Map(courses.map((c) => [c.code, c.credits]))
/** Some courses in the guides have not run this year or have no fixed credits, so nothing could ever meet a line made only of those. */
const checkable = (r: Requirement): Requirement =>
  r.kind !== 'credits' || (r.match.codes ?? []).reduce((t, c) => t + creditsOf.get(c)!, 0) >= r.need ? r
    : { id: r.id, label: r.label, kind: 'manual', text: `${r.text} Pathway can't check this one, because the courses have not run this year or their credits vary.` }

/** An invented student with real courses. */
const attempts: Attempt[] = [
  { code: 'CS 18000', grade: 'A-', status: 'done', term: 'Fall 2025' },
  { code: 'MA 16100', grade: 'B', status: 'done', term: 'Fall 2025' },
  { code: 'SCLA 10100', grade: 'A-', status: 'done', term: 'Fall 2025' },
  { code: 'CS 18200', grade: 'B+', status: 'done', term: 'Spring 2026' },
  { code: 'CS 24000', grade: 'B', status: 'done', term: 'Spring 2026' },
  { code: 'MA 16200', grade: 'B', status: 'done', term: 'Spring 2026' },
  { code: 'PSY 12000', grade: 'A', status: 'done', term: 'Spring 2026' },
  { code: 'CS 25000', grade: 'B', status: 'done', term: 'Fall 2026' },
  { code: 'CS 25100', grade: 'B+', status: 'done', term: 'Fall 2026' },
  { code: 'MA 26100', grade: 'B-', status: 'done', term: 'Fall 2026' },
  { code: 'PHYS 17200', grade: 'B', status: 'done', term: 'Fall 2026' },
]

const later: Term[] = [2029, 2030, 2031].flatMap((year): Term[] => [
  { id: `s${year - 2000}`, name: `Spring ${year}`, season: 'spring', start: `${year}-01-10`, end: `${year}-05-01`, published: false },
  ...(year < 2031 ? [
    { id: `su${year - 2000}`, name: `Summer ${year}`, season: 'summer', start: `${year}-05-15`, end: `${year}-08-04`, published: false },
    { id: `f${year - 2000}`, name: `Fall ${year}`, season: 'fall', start: `${year}-08-22`, end: `${year}-12-11`, published: false },
  ] satisfies Term[] : []),
])

export const purdue: University = {
  id: 'purdue', name: 'Purdue University', short: 'Purdue', city: 'West Lafayette',
  registrar: { name: 'myPurdue', url: 'https://mypurdue.purdue.edu/' },
  links: {
    catalogue: { name: 'Purdue Schedule of Classes', url: SEARCH },
    sections: { name: 'Purdue Schedule of Classes', url: SEARCH },
    audit: { name: 'myPurduePlan', url: 'https://mypurdue.purdue.edu/' },
  },
  timeZone: 'America/Indiana/Indianapolis',
  creditStep: '1', load: { usual: 15, max: 18, summerMax: 9 }, secondYearAt: 30,
  letters: ['F', 'D-', 'D', 'D+', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+'], pass: 'D-',
  gradeHint: 'Use a letter grade, such as B+.', groupLabel: 'University Core',
  source: 'Purdue\'s Schedule of Classes and the 2025-26 College of Science degree guides', dataAsOf: raw.date, seasonsFrom: 'this year',
  sectionsFrom: [{ code: '', name: 'Purdue Schedule of Classes', url: SEARCH, date: raw.sectionsDate!, note: 'West Lafayette campus only. Search by subject and course number.' }],
  // Dates come from the academic calendar up to Summer 2028. Later terms are placeholders for planning.
  terms: [
    { id: 's27', name: 'Spring 2027', season: 'spring', start: '2027-01-11', end: '2027-05-01', published: true },
    { id: 'su27', name: 'Summer 2027', season: 'summer', start: '2027-05-10', end: '2027-08-13', published: false },
    { id: 'f27', name: 'Fall 2027', season: 'fall', start: '2027-08-23', end: '2027-12-11', published: false },
    { id: 's28', name: 'Spring 2028', season: 'spring', start: '2028-01-10', end: '2028-04-29', published: false },
    { id: 'su28', name: 'Summer 2028', season: 'summer', start: '2028-05-15', end: '2028-08-04', published: false },
    { id: 'f28', name: 'Fall 2028', season: 'fall', start: '2028-08-21', end: '2028-12-09', published: false },
    ...later,
  ],
  degrees, courses, sections: sections(raw, 's27'), instructors: raw.instructors!, places: raw.places!.map(({ id, name }) => ({ id, name: name!, area: id })), walk: {}, walkWithin: 0,
  programs: [...programs({ need, manual, codes }).map((p) => ({ ...p, requirements: p.requirements.map(checkable) })), ...listing],
  sample: {
    degree: SCIENCE, programs: ['purdue-computer-science'], attempts, saved: ['CS 30700', 'STAT 35000', 'COM 21700'],
    paste: attempts.map((a) => `${a.code}, ${a.grade ?? 'in progress'}, ${a.term}`).join('\n'),
  },
}
