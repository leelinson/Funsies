import type { Attempt, Day, Degree, Program, ProgramKind, Requirement, Section, Term, University } from '../domain/types'
import { courses as read, programs as more, rules, sections, type Raw, type RawPrograms } from './load'
import data from './nyu-courses.json' with { type: 'json' }
import imported from './nyu-programs.json' with { type: 'json' }

// Courses come from scripts/import-data.mjs. Requirements below are read from the 2026-27 bulletin by hand, checked 2026-12-29:
// https://bulletins.nyu.edu/undergraduate/arts-science/ (programs, college-core-curriculum, academic-policies) and /undergraduate/business/.
const raw = data as unknown as Raw
const CAS = 'nyu-cas'
const STERN = 'nyu-stern'
const BULLETIN = 'https://bulletins.nyu.edu/undergraduate'

const courses = read(raw, (code) => (code.includes('-UB ') ? STERN : CAS), () => BULLETIN, undefined, /^FYSEM-UA /)
const { need, manual } = rules(courses)

const total: Requirement = { id: 'total', label: 'Total credits', kind: 'credits', need: 128, match: {}, shared: true, text: '128 credits to finish the degree.' }
const grades = (text: string) => manual('standing', 'Grades that count', text)
const C_OR_BETTER = 'Every course needs a grade of C or better, and none can be taken pass/fail.'

const ELECTIVES = 'ECON-UA_207 ECON-UA_208 ECON-UA_227 ECON-UA_231 ECON-UA_233 ECON-UA_238 ECON-UA_290 ECON-UA_316 ECON-UA_320 ECON-UA_323 ECON-UA_331 ECON-UA_336 ECON-UA_340 ECON-UA_351 ECON-UA_353 ECON-UA_354 ECON-UA_360 ECON-UA_366 ECON-UA_368 ECON-UA_370 ECON-UA_402'
const POLICY = `${ELECTIVES} ECON-UA_309`
const THEORY = `${ELECTIVES} ECON-UA_310 ECON-UA_345 ECON-UA_365 ECON-UA_367`
const principles = need('intro', 'Introductory economics', 8, 'ECON-UA_1 ECON-UA_2', 'ECON-UA 1 and ECON-UA 2.')
const econometrics = need('econometrics', 'Econometrics', 4, 'ECON-UA_266', 'ECON-UA 266.')
const upper = need('upper', '300-level economics', 8, /^ECON-UA 3\d\d$/, 'At least two of the electives at the 300 level.', true)

const PSYCH_A = 'PSYCH-UA_22 PSYCH-UA_25 PSYCH-UA_29 PSYCH-UA_34 PSYCH-UA_35'
const PSYCH_B = 'PSYCH-UA_30 PSYCH-UA_32 PSYCH-UA_34 PSYCH-UA_35'
const PSYCH_MORE = 'DS-UA_112 PSYCH-UA_2 PSYCH-UA_27 LING-UA_3 PSYCH-UA_48 PSYCH-UA_51 PSYCH-UA_56 PSYCH-UA_59 PSYCH-UA_60 PSYCH-UA_62 PSYCH-UA_74 PSYCH-UA_75 PSYCH-UA_79 PSYCH-UA_81 PSYCH-UA_300 NEURL-UA_302'
const MATH_MORE = 'MATH-UA_240 MATH-UA_248 MATH-UA_262 MATH-UA_268 MATH-UA_263 MATH-UA_264 MATH-UA_329 MATH-UA_333 MATH-UA_338 MATH-UA_334 MATH-UA_349 MATH-UA_352 MATH-UA_358 MATH-UA_353 MATH-UA_375 MATH-UA_377 MATH-UA_382 MATH-UA_393 MATH-UA_394 MATH-UA_397 MATH-UA_398'
const calculus = need('calculus', 'Calculus', 4, 'MATH-UA_121 MATH-UA_131', 'MATH-UA 121 or MATH-UA 131.')

const program = (id: string, name: string, kind: ProgramKind, schools: string[], page: string, requirements: Requirement[]): Program =>
  ({ id: `nyu-${id}`, name, kind, schools, requirements, source: { url: `${BULLETIN}/${page}/`, date: '2026-12-29' } })
const EITHER = [CAS, STERN]

const programs: Program[] = [
  program('economics-policy', 'Economics major, policy', 'major', EITHER, 'arts-science/programs/economics-ba', [
    principles,
    need('micro', 'Intermediate microeconomics', 4, 'ECON-UA_10 ECON-UA_11', 'ECON-UA 10 or ECON-UA 11.'), need('macro', 'Intermediate macroeconomics', 4, 'ECON-UA_12 ECON-UA_13', 'ECON-UA 12 or ECON-UA 13.'),
    need('statistics', 'Statistics', 4, 'ECON-UA_18 ECON-UA_20', 'ECON-UA 18 or ECON-UA 20.'), econometrics,
    need('policy', 'Policy core', 4, 'ECON-UA_227 ECON-UA_231 ECON-UA_238', 'One of ECON-UA 227, ECON-UA 231 or ECON-UA 238.'),
    need('electives', 'Policy electives', 12, POLICY, 'Three courses from the department list of policy electives.'), upper, grades(C_OR_BETTER),
  ]),
  program('economics-theory', 'Economics major, theory', 'major', EITHER, 'arts-science/programs/economics-ba', [
    principles, need('statistics', 'Analytical statistics', 4, 'ECON-UA_20', 'ECON-UA 20.'),
    need('micro', 'Microeconomic analysis', 4, 'ECON-UA_11', 'ECON-UA 11.'), need('macro', 'Macroeconomic analysis', 4, 'ECON-UA_13', 'ECON-UA 13.'), econometrics,
    need('electives', 'Theory electives', 16, THEORY, 'Four courses from the department list of theory electives.'), upper, grades(C_OR_BETTER),
  ]),
  program('computer-science-major', 'Computer science major', 'major', EITHER, 'arts-science/programs/computer-science-ba', [
    need('intro', 'Introduction to programming', 4, 'CSCI-UA_2', 'CSCI-UA 2. Placement can move you past it.'),
    need('core', 'Computer science core', 20, 'CSCI-UA_101 CSCI-UA_102 CSCI-UA_201 CSCI-UA_202 CSCI-UA_310', 'CSCI-UA 101, 102, 201, 202 and 310.'),
    need('discrete', 'Discrete mathematics', 4, 'MATH-UA_120', 'MATH-UA 120.'), calculus,
    need('electives', '400-level electives', 20, /^CSCI-UA 4\d\d$/, 'Five courses numbered CSCI-UA 400 to 499.'), grades(C_OR_BETTER),
  ]),
  program('data-science', 'Data science major', 'major', EITHER, 'arts-science/programs/data-science-ba', [
    need('core', 'Data science core', 16, 'DS-UA_111 DS-UA_112 DS-UA_201 DS-UA_202', 'DS-UA 111, 112, 201 and 202.'),
    need('computing', 'Computer science', 16, 'CSCI-UA_101 CSCI-UA_102 CSCI-UA_473 CSCI-UA_479', 'CSCI-UA 101, 102, 473 and 479.'), calculus,
    need('calculus-2', 'Second calculus course', 4, 'MATH-UA_122 MATH-UA_132', 'MATH-UA 122 or MATH-UA 132.'), need('calculus-3', 'Third calculus course', 4, 'MATH-UA_123 MATH-UA_133', 'MATH-UA 123 or MATH-UA 133.'),
    need('algebra', 'Linear algebra', 4, 'MATH-UA_140 MATH-UA_148', 'MATH-UA 140 or MATH-UA 148.'), need('probability', 'Probability and statistics', 4, 'MATH-UA_185', 'MATH-UA 185.'),
    need('elective', 'Advanced elective', 4, 'DS-UA_205 DS-UA_301 DS-UA_302', 'One of DS-UA 205, DS-UA 301 or DS-UA 302.'),
    manual('minor', 'A minor', '16 credits in any College of Arts and Science minor.'), grades(C_OR_BETTER),
  ]),
  program('mathematics', 'Mathematics major', 'major', EITHER, 'arts-science/programs/mathematics-ba', [
    need('foundation', 'Discrete math and calculus', 12, 'MATH-UA_120 MATH-UA_121 MATH-UA_122', 'MATH-UA 120, 121 and 122.'), need('calculus-3', 'Third calculus course', 4, 'MATH-UA_123 MATH-UA_129', 'MATH-UA 123 or MATH-UA 129.'),
    need('linear', 'Linear algebra', 4, 'MATH-UA_140 MATH-UA_148', 'MATH-UA 140 or MATH-UA 148.'), need('analysis', 'Analysis', 4, 'MATH-UA_325 MATH-UA_328', 'MATH-UA 325 or MATH-UA 328.'), need('algebra', 'Algebra', 4, 'MATH-UA_343 MATH-UA_348', 'MATH-UA 343 or MATH-UA 348.'),
    need('advanced', 'Advanced electives', 12, MATH_MORE, 'Three courses from the department list of advanced electives.'),
    need('general', 'Mathematics electives', 12, /^MATH-UA (1[2-9]\d|[2-9]\d\d)$/, 'Three more courses numbered MATH-UA 120 or higher.'), grades(C_OR_BETTER),
  ]),
  program('psychology', 'Psychology major', 'major', EITHER, 'arts-science/programs/psychology-ba', [
    need('intro', 'Introduction to psychology', 4, 'PSYCH-UA_1', 'PSYCH-UA 1.'), need('statistics', 'Statistics', 4, 'PSYCH-UA_10 PSYCH-UA_11', 'PSYCH-UA 10 or PSYCH-UA 11.'),
    need('quantitative', 'Second quantitative course', 4, 'PSYCH-UA_8 PSYCH-UA_10 PSYCH-UA_11 DS-UA_112 PSYCH-UA_60', 'One more of PSYCH-UA 8, 10 or 11, or a quantitative elective such as PSYCH-UA 60 or DS-UA 112. Some PSYCH-UA 300 topics also count, so check with the department.'),
    need('core-a', 'Core A, natural science', 8, PSYCH_A, 'Two of PSYCH-UA 22, 25, 29, 34 and 35.'), need('core-b', 'Core B, social science', 8, PSYCH_B, 'Two of PSYCH-UA 30, 32, 34 and 35.'),
    need('lab', 'Core C, laboratory', 4, 'PSYCH-UA_39 PSYCH-UA_40 PSYCH-UA_42 PSYCH-UA_46 PSYCH-UA_53', 'One of PSYCH-UA 39, 40, 42, 46 or 53.'),
    need('electives', 'Advanced electives', 8, PSYCH_MORE, 'Two courses from the department list of advanced electives.'), grades(C_OR_BETTER),
  ]),
  program('economics-minor', 'Economics minor, policy', 'minor', EITHER, 'arts-science/programs/economics-minor', [
    principles, need('statistics', 'Statistics', 4, 'ECON-UA_18', 'ECON-UA 18.'), need('international', 'International economics', 4, 'ECON-UA_238', 'ECON-UA 238.'),
    need('electives', 'Policy electives', 8, POLICY, 'Two courses from the department list of policy electives.'), grades(C_OR_BETTER),
  ]),
  program('computer-science', 'Computer science minor', 'minor', EITHER, 'arts-science/programs/computer-science-minor', [
    need('core', 'Computer science core', 12, 'CSCI-UA_101 CSCI-UA_102 CSCI-UA_201', 'CSCI-UA 101, 102 and 201.'),
    need('elective', 'One more course', 4, /^CSCI-UA (202|310|4\d\d)$/, 'CSCI-UA 202, CSCI-UA 310, or a course numbered CSCI-UA 400 to 499.'), grades(C_OR_BETTER),
  ]),
  program('mathematics-minor', 'Mathematics minor', 'minor', EITHER, 'arts-science/programs/mathematics-minor', [
    need('courses', 'Mathematics courses', 16, /^MATH-UA (1[2-9]\d|[2-9]\d\d)$/, 'Four courses numbered MATH-UA 120 or higher. Calculus I to III and Mathematics for Economics I to III cannot be mixed.'), grades(C_OR_BETTER),
  ]),
  program('psychology-minor', 'Psychology minor', 'minor', EITHER, 'arts-science/programs/psychology-minor', [
    need('intro', 'Introduction to psychology', 4, 'PSYCH-UA_1', 'PSYCH-UA 1.'), need('core-a', 'Core A, natural science', 4, PSYCH_A, 'One of PSYCH-UA 22, 25, 29, 34 or 35.'),
    need('core-b', 'Core B, social science', 4, PSYCH_B, 'One of PSYCH-UA 30, 32, 34 or 35.'), need('elective', 'Advanced elective', 4, PSYCH_MORE, 'One course from the department list of advanced electives.'), grades(C_OR_BETTER),
  ]),
  program('business-studies', 'Business studies minor, track A', 'minor', [CAS], 'arts-science/programs/business-studies-minor', [
    principles, calculus,
    need('statistics', 'Statistics and regression', 4, 'STAT-UB_103', 'STAT-UB 103, or another accepted statistics course together with STAT-UB 3. Pathway checks STAT-UB 103 only.'),
    need('accounting', 'Financial accounting', 4, 'ACCT-UB_1', 'ACCT-UB 1.'),
    need('elective', 'Stern core elective', 4, 'MGMT-UB_1 MGMT-UB_2 MKTG-UB_1 OPMG-UB_1 TECH-UB_1', 'One of MGMT-UB 1, MGMT-UB 2, MKTG-UB 1, OPMG-UB 1 or TECH-UB 1.'),
    grades(`${C_OR_BETTER} Economics majors follow track B instead.`),
  ]),
  program('finance', 'Finance concentration', 'concentration', [STERN], 'business/programs/business-bs', [
    need('corporate', 'Corporate finance', 3, 'FINC-UB_7', 'FINC-UB 7, after FINC-UB 2.'),
    need('electives', 'Advanced finance electives', 9, /^(FINC-UB (?!2$|7$)\d+|ACCT-UB 23|ECON-UB 23[03]|MULT-UB 27|OPMG-UB 30)$/, 'Three approved finance electives, for at least 12 upper-level credits in all. Some graduate courses also count.'),
  ]),
  program('marketing', 'Marketing concentration', 'concentration', [STERN], 'business/programs/business-bs', [
    need('core', 'Consumers and research', 6, 'MKTG-UB_2 MKTG-UB_9', 'MKTG-UB 2 and MKTG-UB 9, after MKTG-UB 1.'),
    need('electives', 'Marketing electives', 6, /^(MKTG-UB (?!1$|2$|9$)\d+|BSPA-UB (51|137)|MULT-UB (110|302)|TECH-UB 38)$/, '6 credits of approved marketing electives. One graduate course also counts.'),
  ]),
  program('management', 'Management and organizations concentration', 'concentration', [STERN], 'business/programs/business-bs', [
    need('electives', 'Management electives', 12, /^(MGMT-UB (?!1$|2$)\d+|BSPA-UB 103|ECON-UB 15|MULT-UB (5|7|16|20|86)|TECH-UB 70)$/, 'Four approved management electives, for at least 12 credits. From the class of 2028, one must be a MGMT-UB course.'),
    manual('strategy', 'Management core', 'MGMT-UB 1 and, from the class of 2028, MGMT-UB 2. Both also count in the functional business core.'),
  ]),
]

const degrees: Degree[] = [
  {
    id: CAS, name: 'Bachelor of Arts', school: 'College of Arts and Science',
    requirements: [
      total,
      need('writing', 'College writing', 4, 'EXPOS-UA_1', 'EXPOS-UA 1 in your first year. Students in the international writing sequence take different courses.'),
      need('seminar', 'First-year seminar', 4, /^FYSEM-UA /, 'One first-year seminar, open only to first-year students.'),
      manual('language', 'Foreign language', 'Proficiency through the full intermediate level, usually two years of study. An exam or placement can satisfy it, which only an adviser can confirm.'),
      { id: 'core', label: 'Contemporary culture core', kind: 'spread', groups: ['Texts and ideas', 'Cultures and contexts', 'Expressive culture'], each: 4, count: 3, text: 'One course in each of these 3 areas. A major or minor in the humanities can replace expressive culture.' },
      manual('societies', 'Societies and the social sciences', 'One approved department course, or a designated major or minor in the social sciences such as economics or psychology. NYU keeps the list on the Core Curriculum website.'),
      { id: 'inquiry', label: 'Scientific inquiry core', kind: 'spread', groups: ['Quantitative reasoning', 'Physical science', 'Life science'], each: 4, count: 3, text: 'One course in each of quantitative reasoning, physical science and life science. Majors in the natural sciences are exempt.' },
      { id: 'home', label: 'Credits in the College', kind: 'credits', need: 64, match: { school: CAS }, shared: true, text: 'At least 64 credits in College of Arts and Science courses, the ones ending in -UA.' },
      manual('gpa', 'Minimum GPA', 'A cumulative GPA of at least 2.0, and at least 2.0 in your major. Pathway does not calculate this, so check Albert.'),
    ],
    combinations: [
      { label: 'One major', kinds: { major: 1 } }, { label: 'Two majors', kinds: { major: 2 } },
      { label: 'A major and a minor', kinds: { major: 1, minor: 1 } }, { label: 'A major and two minors', kinds: { major: 1, minor: 2 } }, { label: 'Two majors and a minor', kinds: { major: 2, minor: 1 } },
    ],
    shareLimit: { courses: 2, text: 'No more than two courses can count toward two programs, and some departments allow fewer. Both departments have to approve.' },
    limits: [],
  },
  {
    id: STERN, name: 'Bachelor of Science in Business', school: 'Stern School of Business',
    requirements: [
      total,
      need('calculus', 'Calculus', 4, /^MATH-UA (12[1-39])$/, 'MATH-UA 121 or a higher calculus course.'), need('commerce', 'Commerce and culture', 4, 'MULT-UB_100', 'MULT-UB 100.'),
      { id: 'core', label: 'Liberal arts core', kind: 'spread', groups: ['Texts and ideas', 'Cultures and contexts'], each: 4, count: 2, text: 'One course in each of texts and ideas, and cultures and contexts. Global Cultures in Liberal Studies can replace the second.' },
      need('science', 'Natural science', 4, /^(CORE-UA [23]\d\d|BIOL-UA .*|CHEM-UA .*|ANTH-UA (2|11[567]|205|137|302|326)|ENVST-UA (100|226|275|323|346|360)|PSYCH-UA (22|25|29|34|35))$/, 'One course from the Stern list, such as CORE-UA 200 to 399, any BIOL-UA or CHEM-UA course, or PSYCH-UA 25.'),
      need('impact', 'Social impact core', 14, 'SOIM-UB_125 SOIM-UB_65 SOIM-UB_6 SOIM-UB_12', 'SOIM-UB 125, 65, 6 and 12.'),
      need('economics', 'Microeconomics', 4, 'ECON-UB_2', 'ECON-UB 2.'), need('statistics', 'Statistics', 4, 'STAT-UB_103', 'STAT-UB 103, or STAT-UB 3 with the proficiency exam.'), need('accounting', 'Financial accounting', 4, 'ACCT-UB_1', 'ACCT-UB 1.'),
      need('business', 'Functional business core', 20, 'ACCT-UB_4 FINC-UB_2 TECH-UB_1 MGMT-UB_1 MKTG-UB_1 OPMG-UB_1 MGMT-UB_2', 'At least 5 of these 7: ACCT-UB 4, FINC-UB 2, TECH-UB 1, MGMT-UB 1, MGMT-UB 2, MKTG-UB 1 and OPMG-UB 1. Your concentration can require one of them.'),
      need('global', 'Global economy', 4, 'ECON-UB_11', 'ECON-UB 11.'), need('capstone', 'Consulting capstone', 3, 'MULT-UB_303', 'MULT-UB 303.'),
      { id: 'home', label: 'Business credits', kind: 'credits', need: 64, match: { school: STERN }, shared: true, text: 'At least 64 credits of business courses taken at Stern.' },
      manual('cohort', 'Cohort leadership program', 'MULT-UB 9, which carries no credit.'),
    ],
    combinations: [
      { label: 'One concentration', kinds: { concentration: 1 } }, { label: 'Two concentrations', kinds: { concentration: 2 } },
      { label: 'A concentration and a minor', kinds: { concentration: 1, minor: 1 } }, { label: 'Two concentrations and a minor', kinds: { concentration: 2, minor: 1 } }, { label: 'A concentration and a major', kinds: { concentration: 1, major: 1 } },
    ],
    limits: [],
  },
]

/** An invented student with real courses. */
const attempts: Attempt[] = [
  { code: 'ECON-UA 2', grade: 'A-', status: 'done', term: 'Fall 2025' },
  { code: 'MATH-UA 131', grade: 'B', status: 'done', term: 'Fall 2025' },
  { code: 'EXPOS-UA 1', grade: 'A-', status: 'done', term: 'Fall 2025' },
  { code: 'FYSEM-UA 500', grade: 'A', status: 'done', term: 'Fall 2025' },
  { code: 'ECON-UA 1', grade: 'B+', status: 'done', term: 'Spring 2026' },
  { code: 'MATH-UA 132', grade: 'B', status: 'done', term: 'Spring 2026' },
  { code: 'PSYCH-UA 1', grade: 'B+', status: 'done', term: 'Spring 2026' },
  { code: 'CORE-UA 400', grade: 'A-', status: 'done', term: 'Spring 2026' },
  { code: 'ECON-UA 18', grade: 'B', status: 'done', term: 'Fall 2026' },
  { code: 'CSCI-UA 2', grade: 'A', status: 'done', term: 'Fall 2026' },
  { code: 'CORE-UA 306', grade: 'B+', status: 'done', term: 'Fall 2026' },
]

const later: Term[] = [2028, 2029, 2030, 2031].flatMap((year): Term[] => [
  { id: `j${year - 2000}`, name: `January ${year}`, season: 'january', start: `${year}-01-03`, end: `${year}-01-21`, published: false },
  { id: `s${year - 2000}`, name: `Spring ${year}`, season: 'spring', start: `${year}-01-24`, end: `${year}-05-08`, published: false },
  ...(year < 2031 ? [
    { id: `su${year - 2000}`, name: `Summer ${year}`, season: 'summer', start: `${year}-05-22`, end: `${year}-08-13`, published: false },
    { id: `f${year - 2000}`, name: `Fall ${year}`, season: 'fall', start: `${year}-09-05`, end: `${year}-12-14`, published: false },
  ] satisfies Term[] : []),
])

// Copied from a list supplied to the project on 29 December 2026: section, days, start and end. It names no lecture or recitation.
const calculusSections: Section[] = `001 13 570 645,002 5 480 555,003 5 570 645,005 5 840 915,006 13 930 1005,007 5 750 825,008 5 840 915,010 5 1015 1090,016 24 750 825,017 5 480 555,018 5 570 645,
019 5 750 825,020 5 840 915,021 24 570 645,022 5 750 825,023 5 840 915,024 5 930 1005,025 5 1015 1090,026 13 480 555,027 5 480 555,028 5 660 735`.split(/,\s*/).map((row) => {
  const [number, days, start, end] = row.split(' ')
  return { id: `MATH-UA-121-s27-${number}`, course: 'MATH-UA 121', term: 's27', comp: days.length > 1 ? 'TWICE' : 'WEEKLY', code: `Section ${number}`, officialId: number, status: 'unknown',
    meetings: [...days].map((d) => ({ day: Number(d) as Day, start: Number(start), end: Number(end) })) }
})

export const nyu: University = {
  id: 'nyu', name: 'New York University', short: 'NYU', city: 'New York',
  registrar: { name: 'Albert', url: 'https://albert.nyu.edu/' },
  links: {
    catalogue: { name: 'NYU Bulletins', url: 'https://bulletins.nyu.edu/' },
    sections: { name: 'NYU Class Search', url: 'https://bulletins.nyu.edu/class-search/' },
    audit: { name: 'Degree progress in Albert', url: 'https://www.nyu.edu/albert' },
  },
  timeZone: 'America/New_York',
  creditStep: '1', load: { usual: 16, max: 18, summerMax: 8 }, secondYearAt: 32,
  letters: ['F', 'D', 'D+', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A'], pass: 'D',
  gradeHint: 'Use a letter grade, such as B+.', groupLabel: 'Core area',
  source: 'the 2026-27 NYU Bulletins', dataAsOf: raw.date,
  noSections: 'NYU asks automated readers to stay out of its class search. Pathway has Spring 2027 class times for computer science, journalism, Calculus I and some Stern courses only, and you can add the rest yourself.',
  sectionsFrom: [
    { code: '-GB ', name: 'NYU Stern graduate schedule', url: 'https://ais.stern.nyu.edu/aismw/get_course_schedule/1274', date: raw.sectionsDate!, note: 'A graduate course. Many meet for part of the term only, so check the dates.' },
    { code: 'MATH-UA 121', name: 'NYU Class Search', url: 'https://bulletins.nyu.edu/class-search/', date: '2026-12-29', note: 'These sections come from a list supplied to Pathway, not from the math department. It does not say which are lectures or recitations, or which go together, so check in Albert.' },
    { code: 'CSCI-UA ', name: 'NYU Computer Science', url: 'https://cs.nyu.edu/dynamic/courses/schedule/?semester=spring_2027&level=UA', date: raw.sectionsDate! },
    { code: 'JOUR-UA ', name: 'NYU Journalism', url: 'https://journalism.nyu.edu/about-us/courses/2027-spring/', date: raw.sectionsDate! },
    { code: '-UB ', name: 'NYU Stern Center for Sustainable Business', url: 'https://www.stern.nyu.edu/experience-stern/about/departments-centers-initiatives/centers-of-research/center-sustainable-business/news-events/csb-insights/spring-2027-undergraduate-courses-sustainable-business-0', date: raw.sectionsDate! },
  ],
  // Spring and Summer 2027 are the published dates. Later terms are placeholders for planning.
  terms: [
    { id: 's27', name: 'Spring 2027', season: 'spring', start: '2027-01-19', end: '2027-05-04', published: false },
    { id: 'su27', name: 'Summer 2027', season: 'summer', start: '2027-05-17', end: '2027-08-11', published: false },
    { id: 'f27', name: 'Fall 2027', season: 'fall', start: '2027-09-01', end: '2027-12-14', published: false },
    ...later,
  ],
  // Walking times between buildings are not published, so they stay unknown.
  degrees, courses, sections: [...sections(raw, 's27'), ...calculusSections], instructors: raw.instructors!, places: raw.places!.map(({ id, name }) => ({ id, name: name!, area: id })), walk: {}, walkWithin: 0,
  // Two pages hold more programs than the ones written by hand above.
  programs: [...programs, ...more(imported as RawPrograms, 'nyu', { both: EITHER, arts: [CAS], business: [STERN] }, programs, (id) => id === 'business-studies-minor-track-b' || (id.endsWith('-concentration') && !/^(finance|marketing|management)/.test(id)))],
  unsupported: ['Tisch School of the Arts', 'Tandon School of Engineering', 'Steinhardt', 'Gallatin', 'Liberal Studies', 'NYU Abu Dhabi', 'NYU Shanghai'],
  sample: {
    degree: CAS, programs: ['nyu-economics-policy', 'nyu-psychology-minor'], attempts,
    saved: ['ECON-UA 238', 'PSYCH-UA 32', 'PSYCH-UA 25'],
    paste: attempts.map((a) => `${a.code}, ${a.grade ?? 'in progress'}, ${a.term}`).join('\n'),
  },
}
