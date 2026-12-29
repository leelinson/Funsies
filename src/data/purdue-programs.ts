import type { Program, Requirement } from '../domain/types'
import type { rules } from './load'

// Read by hand from the 2025-2026 College of Science degree guides, one per major. Only majors whose every credit is checked leave out `partial`.
// Courses numbered 50000 and up are not in Pathway, so they are named in the text and never in a course list.
const CURRENT = 'https://www.purdue.edu/science/Current_Students/majors'
const ARCHIVE = 'https://www.purdue.edu/science/archive/docs/current-students/majors'

const EDUCATION: Record<string, string> = {
  EDCI_20002: 'English language learners seminar', EDCI_20500: 'Exploring teaching as a career', EDCI_27000: 'Educational technology', EDCI_28500: 'Multiculturalism and education', EDCI_28550: 'Multicultural education and community',
  EDCI_30900: 'Reading in secondary schools', EDCI_35000: 'Community issues for educators', EDCI_37001: 'Teaching English as a new language', EDCI_42500: 'Teaching secondary mathematics I', EDCI_42600: 'Teaching secondary mathematics II',
  EDCI_42800: 'Teaching middle school science', EDCI_49800: 'Supervised teaching', EDPS_20001: 'Special populations seminar', EDPS_23500: 'Learning and motivation', EDPS_24000: 'Children with gifts and talents', EDPS_24001: 'Foundations of gifted education',
  EDPS_24800: 'Differentiating instruction', EDPS_26501: 'The inclusive classroom', EDPS_32700: 'Classroom assessment', EDPS_36201: 'Positive behavioral supports', EDPS_43010: 'Managing learning environments', EDST_20010: 'Educational policies and laws',
}
const GRADUATE = 'Pathway does not list courses numbered 50000 and up.'

export const programs = ({ need, manual }: ReturnType<typeof rules>): Program[] => {
  const major = (slug: string, name: string, url: string, requirements: Requirement[]): Program =>
    ({ id: `purdue-${slug}`, name: `${name} major`, kind: 'major', schools: ['purdue-science'], partial: true, source: { url, date: '2026-12-29' }, requirements })
  const grades = (text: string) => manual('grades', 'Grades that count', text)
  const byAdvisor = (text: string) => manual('selectives', 'Selectives', `${text} The guide does not list the courses, so choose them with your advisor.`)
  // One line per course, because Purdue lets the credits of these vary.
  const education = (list: string) => list.split(' ').map((entry) => {
    const [code, credits] = entry.split(':')
    return need(code.toLowerCase().replace('_', '-'), EDUCATION[code], +credits, code, `${code.replace('_', ' ')}.`)
  })
  const secondaryScience = need('science-methods', EDUCATION.EDCI_42800, 2, 'EDCI_42800', 'EDCI 42800 or EDCI 55800. Pathway does not list EDCI 55800.')
  const pathway = manual('pathway', 'Learner specialty pathway', 'One course in a learner specialty pathway. The guide does not list the courses.')

  const calculus1 = need('calculus-1', 'Calculus I', 4, 'MA_16100 MA_16500', 'MA 16100 or MA 16500.')
  const calculus2 = need('calculus-2', 'Calculus II', 4, 'MA_16200 MA_16600', 'MA 16200 or MA 16600.')
  const calculus3 = need('calculus-3', 'Calculus III', 4, 'MA_26100 MA_27101', 'MA 26100 or MA 27101.')
  const multivariate = need('calculus-3', 'Calculus III', 4, 'MA_26100', 'MA 26100.')
  const calculus = manual('calculus', 'Calculus', 'Calculus I, II and III. The guide does not name the courses.')
  const calculus12 = manual('calculus', 'Calculus', 'Calculus I and II. The guide does not name the courses.')
  const linear = need('linear', 'Linear algebra', 3, 'MA_26500 MA_35100', 'MA 26500 or MA 35100.')
  const linear351 = need('linear', 'Linear algebra', 3, 'MA_35100', 'MA 35100.')
  const analysis = need('analysis', 'Analysis', 3, 'MA_34100 MA_44000', 'MA 34100 or MA 44000.')
  const algebra = need('algebra', 'Algebra', 3, 'MA_45300 MA_45000', 'MA 45300 or MA 45000.')
  const probability = need('probability', 'Probability', 3, 'MA_41600 STAT_41600', 'MA 41600 or STAT 41600.')
  const probability516 = need('probability', 'Probability', 3, 'MA_41600 STAT_41600', 'MA 41600, STAT 41600 or STAT 51600. Pathway does not list STAT 51600.')
  const theory = need('theory', 'Statistical theory', 3, 'STAT_41700', 'STAT 41700 or STAT 51700. Pathway does not list STAT 51700.')
  const statistics = need('statistics', 'Statistics', 3, 'STAT_35000 STAT_35500', 'STAT 35000 or STAT 35500.')
  const statistics511 = need('statistics', 'Statistics', 3, 'STAT_35000', 'STAT 35000 or STAT 51100. Pathway does not list STAT 51100.')
  const regression = manual('regression', 'Applied regression', `STAT 51200. ${GRADUATE}`)

  const chemistry1 = need('chemistry-1', 'General chemistry I', 4, 'CHM_12500 CHM_11510 CHM_11520', 'CHM 12500, or CHM 11510 with CHM 11520.')
  const chemistry2 = need('chemistry-2', 'General chemistry II', 4, 'CHM_12600 CHM_11610 CHM_11620', 'CHM 12600, or CHM 11610 with CHM 11620.')
  const mechanics = need('physics-1', 'Physics I', 4, 'PHYS_17200', 'PHYS 17200.')
  const electricity = need('physics-2', 'Physics II', 4, 'PHYS_27200 PHYS_24100 PHYS_25200', 'PHYS 27200, or PHYS 24100 with PHYS 25200.')

  const C = grades('Every required course and selective, and the courses you need before them, takes a C or better.')
  const POINTS = 'Average at least 2.0 in the required major courses.'

  const dataScience = need('intro', 'Introduction to data science', 3, 'CS_24200 STAT_24200', 'CS 24200 or STAT 24200.')
  const ethics = need('ethics', 'Ethics selective', 3, 'ILS_23000 PHIL_20700 PHIL_20800', 'One of ILS 23000, PHIL 20700 or PHIL 20800.')
  const capstone = manual('capstone', 'Capstone', 'CS 44100, the recommended option, or another approved capstone experience.')
  const dataStatistics = need('statistics', 'Statistics', 9, 'STAT_35500 STAT_41600 STAT_41700', 'STAT 35500, 41600 and 41700.')
  const dataCore = need('core', 'Computer science core', 17, 'CS_18000 CS_18200 CS_38003 CS_25300 CS_37300 CS_44000', 'CS 18000, 18200, 38003, 25300, 37300 and 44000.')
  // Manual because a list would let both courses of an either-or pair fill the two places.
  const dataSelectives = manual('selectives', 'Computer science selectives', 'Two of these: CS 30700 or 40800, CS 31400, CS 34800 or 44800, CS 38100 or 48300, CS 35500, CS 43900, CS 47100, CS 47300, CS 47500. Only one course from each "or" pair counts.')
  const MORE_STATISTICS = 'STAT 50600, 51200, 51300, 51400, 52200 and 52500 also count, but Pathway does not list them.'

  const computing = need('core', 'Computer science core', 21, 'CS_18000 CS_18200 CS_24000 CS_25000 CS_25100 CS_25200', 'CS 18000, 18200, 24000, 25000, 25100 and 25200.')
  const track = manual('track', 'Track', 'At least one track, with its required courses and electives. The guide does not say which courses belong to which track, so check yours with your advisor.')

  const physics = need('core', 'Physics core', 35, 'PHYS_17200 PHYS_27200 PHYS_30600 PHYS_30700 PHYS_31000 PHYS_33000 PHYS_34000 PHYS_34400 PHYS_36000 PHYS_42200 PHYS_45000', 'PHYS 17200, 27200, 30600, 30700, 31000, 33000, 34000, 34400, 36000, 42200 and 45000. Take the honors sections of PHYS 17200 and 27200.')
  const thermal = manual('thermal', 'Thermal and statistical physics', `PHYS 51500. ${GRADUATE}`)
  const CHEMISTRY = 'The plan also has CHM 11510 and CHM 11610 with their labs'
  const physicsPlan = manual('foundation', 'Chemistry and calculus', `${CHEMISTRY}, and Calculus I, II and III. The guide does not name the calculus courses.`)
  const advancedLab = manual('advanced-lab', 'Advanced lab', `PHYS 53600 or PHYS 58000. ${GRADUATE}`)
  const honorsResearch = manual('research', 'Independent research', `PHYS 59300. ${GRADUATE}`)
  const physicsGrades = grades('Average at least 2.0 in PHYS and ASTR courses.')
  const physicsHonors = grades('Average at least 3.0 in PHYS and ASTR courses, and at least 3.0 overall.')

  const eapsGrades = grades('Every course needs a C- or better, except language and culture, general education and electives. Average at least 2.0 in EAPS courses.')
  const chemistryGrades = grades('Average at least 2.0 in CHM courses.')

  const biology = need('core', 'Biology core', 17, 'BIOL_12100 BIOL_13100 BIOL_23100 BIOL_23200 BIOL_24100 BIOL_24200 BIOL_28600', 'BIOL 12100, 13100, 23100, 23200, 24100, 24200 and 28600.')
  const firstLab = need('first-lab', 'First-year biology lab', 2, 'BIOL_13500 BIOL_14503 BIOL_14504 BIOL_14505', 'One of BIOL 13500, 14503, 14504 or 14505.')
  const biologyChemistry = need('chemistry', 'General chemistry', 5, 'CHM_12901', 'CHM 12901.')
  const organic = need('organic', 'Organic chemistry', 8, 'CHM_25500 CHM_25501 CHM_25600 CHM_25601', 'CHM 25500, 25501, 25600 and 25601.')
  const biochemistry = need('biochemistry', 'Biochemistry', 4, 'CHM_33900 CHM_33901', 'CHM 33900 and 33901.')
  const PAIRS = 'Take PHYS 23300 and 23400, or PHYS 17200 with either PHYS 27200 or both PHYS 24100 and 25200.'
  const lifePhysics = [need('physics-1', 'Physics I', 4, 'PHYS_23300 PHYS_17200', PAIRS), need('physics-2', 'Physics II', 4, 'PHYS_23400 PHYS_27200 PHYS_24100 PHYS_25200', PAIRS)]
  const biologyStatistics = manual('statistics', 'Statistics', `STAT 50300. ${GRADUATE}`)
  const advanced = manual('advanced', 'Advanced biology lecture', `One approved BIOL lecture numbered 50000 or up, worth 2 or 3 credits. ${GRADUATE}`)
  const baseLab = manual('base-lab', 'Base lab', 'One approved lab course, plus experiment design and data analysis through courses or research. Check which courses count with your advisor.')
  const biologyGrades = grades('Average at least 2.0 in the biology courses this major requires.')
  const lifeScience = [biology, firstLab, biologyChemistry, organic, biochemistry, ...lifePhysics, biologyStatistics]
  const INTERMEDIATE = 'BIOL_32800 BIOL_36700 BIOL_38700 BIOL_41500 BIOL_41600 BIOL_42000 BIOL_43600'
  const GROUP_A = 'BIOL_38700 BIOL_41500 BIOL_41600 BIOL_42000 BIOL_43600 BIOL_43800 BIOL_44400 BIOL_44600 BIOL_47800 BIOL_48100 BCHM_43400'
  const GROUP_B = 'BIOL_20400 BIOL_32101 BIOL_32800 BIOL_36700 BIOL_41919 BIOL_48300 HORT_30100'
  const TOPICS = 'Some BIOL 49500 topics and courses numbered 50000 and up also count, but are not checked here.'

  const support = manual('support', 'Supporting area', '18 credits that you choose for your goals and get approved.')
  const sciences = (text: string) => manual('science', 'Interdisciplinary science core', `${text} The guide does not list the courses.`)
  const OTHERS = 'Selectives in general chemistry, biology and Earth, atmospheric and planetary sciences'
  const interdisciplinaryGrades = grades('Average at least 2.0 overall.')
  const anyStatistics = (text: string, codes = 'STAT_35000 STAT_35500') => need('statistics', 'Statistics', 3, codes, text)

  return [
    major('actuarial-science', 'Actuarial science', `${ARCHIVE}/25-26-acsc.pdf`, [
      calculus, need('mathematics', 'Mathematics', 10, 'MA_35100 MA_36600 MA_37300', 'MA 35100, 36600 and 37300.'), probability, statistics,
      need('actuarial', 'Actuarial statistics', 19, 'STAT_41700 STAT_42000 STAT_47201 STAT_47301 STAT_47401 STAT_47902', 'STAT 41700, 42000, 47201, 47301, 47401 and 47902.'),
      need('economics', 'Economics', 6, 'ECON_25100 ECON_25200', 'ECON 25100 and 25200.'),
      manual('management', 'Management', 'MGMT 20000, 20100 and 31000. The current course list no longer has these numbers, so ask your advisor what replaces them.'),
      manual('topics', 'Advanced actuarial topics', 'The plan has STAT 49000 on risk modeling. It also offers STAT 47501 and MA 48200, each of which can be a free elective instead.'),
      grades('Average at least 2.5 in the required MA, STAT, MGMT and ECON courses, not counting Calculus I, II, III and STAT 35000.'),
    ]),
    major('actuarial-science-honors', 'Actuarial science honors', `${ARCHIVE}/25-26-asho.pdf`, [
      calculus, need('mathematics', 'Mathematics', 10, 'MA_35100 MA_36600 MA_37300', 'MA 35100, 36600 and 37300.'), probability, statistics,
      need('actuarial', 'Actuarial statistics', 18, 'STAT_41700 STAT_42000 STAT_47201 STAT_47301 STAT_47401 STAT_47902', 'STAT 41700, 42000, 47201, 47301, 47401 and 47902.'),
      need('economics', 'Economics', 6, 'ECON_25100 ECON_25200', 'ECON 25100 and 25200.'),
      manual('management', 'Management', 'MGMT 20000, 20100, 31000 and 41100. The current course list no longer has these numbers, so ask your advisor what replaces them.'),
      manual('topics', 'Advanced topics and capstone', 'The plan has STAT 49000 twice, on risk modeling and as a capstone. It also offers STAT 47501 and MA 48200, each of which can be a free elective instead.'),
      grades('At least 3.3 overall, a B in every required MA and STAT course, and a B- in ECON 25100, ECON 25200, MGMT 31000 and MGMT 41100. A set of advanced actuarial courses needs a 3.5 average.'),
    ]),
    major('applied-mathematics', 'Applied mathematics', `${ARCHIVE}/25-26-apma-dpg.pdf`, [
      calculus, need('core', 'Mathematics core', 15, 'MA_30300 MA_35100 MA_35301 MA_36600 MA_42500', 'MA 30300, 35100, 35301, 36600 and 42500.'), need('numerical', 'Numerical methods', 3, 'CS_31400', 'CS 31400.'),
      analysis, algebra, need('signals', 'Fourier analysis or signals', 3, 'MA_42800 MA_34900', 'MA 42800 or MA 34900.'), statistics,
      byAdvisor('Two mathematics or statistics electives, 6 credits.'), grades('Average at least 2.0 in the MA, STAT and CS courses this major requires, not counting Calculus I, II and III.'),
    ]),
    major('mathematics-business', 'Mathematics and business', `${ARCHIVE}/25-26-mabu-dpg.pdf`, [
      calculus, need('core', 'Mathematics core', 13, 'MA_35100 MA_35301 MA_36600 MA_37300', 'MA 35100, 35301, 36600 and 37300.'), analysis, statistics, probability516,
      need('theory', 'Stochastic processes or statistical theory', 3, 'MA_43200 STAT_41700', 'MA 43200, STAT 41700 or STAT 51700. Pathway does not list STAT 51700.'), regression,
      manual('minor', 'A minor', 'The plan sets aside courses for a minor. Ask your advisor which minors count.'), grades(POINTS),
    ]),
    major('mathematics-education', 'Mathematics education', `${ARCHIVE}/25-26-maed-dpg.pdf`, [
      calculus, need('core', 'Mathematics core', 16, 'MA_35100 MA_36600 MA_37500 MA_46000 MA_48400', 'MA 35100, 36600, 37500, 46000 and 48400.'), need('proof', 'Proofs or analysis', 3, 'MA_30100 MA_34100', 'MA 30100 or MA 34100.'), algebra,
      need('statistics', 'Probability and statistics', 6, 'STAT_31100 STAT_35000', 'STAT 31100 and STAT 35000.'),
      ...education('EDCI_20500:3 EDST_20010:1 EDCI_28550:3 EDPS_36201:2 EDCI_37001:3 EDPS_20001:1 EDPS_23500:2 EDPS_24001:2 EDPS_26501:2 EDCI_27000:1 EDCI_30900:1 EDCI_42500:3 EDCI_42600:3 EDPS_32700:1 EDPS_43010:1 EDCI_49800:12'),
      manual('seminar', 'Mathematics education seminar', 'EDCI 22500. The current course list no longer has this number, so ask your advisor what replaces it.'), pathway,
      grades('No grade below C and an average of 3.0 in professional education courses. At least 2.5 overall. The guide gives both 2.5 and 3.0 as the average for MA, STAT and CS courses, so check with your advisor.'),
    ]),
    major('core-mathematics', 'Core mathematics', `${ARCHIVE}/25-26-math-dpg.pdf`, [
      calculus12, multivariate, need('core', 'Mathematics core', 13, 'MA_35100 MA_35301 MA_36600 MA_42500', 'MA 35100, 35301, 36600 and 42500.'), analysis, algebra, statistics,
      byAdvisor('Three mathematics selectives, 9 credits.'), grades(POINTS),
    ]),
    major('core-mathematics-honors', 'Core mathematics honors', `${ARCHIVE}/25-26-maho-dpg.pdf`, [
      calculus, need('core', 'Honors mathematics core', 22, 'MA_35301 MA_36600 MA_42500 MA_42800 MA_44000 MA_44200 MA_45000', 'MA 35301, 36600, 42500, 42800, 44000, 44200 and 45000. Take MA 35100 first if you need it for MA 35301.'), statistics,
      byAdvisor('At least two mathematics selectives, 6 credits, and a third if you skip MA 35100.'), grades('Average at least 3.5 in the required major courses, and at least 3.5 in MA 44000, 44200 and 45000.'),
    ]),
    major('mathematics-statistics', 'Mathematics and statistics', `${ARCHIVE}/25-26-masi-dpg.pdf`, [
      calculus, need('core', 'Mathematics core', 9, 'MA_35100 MA_35301 MA_43200', 'MA 35100, 35301 and 43200.'), analysis, statistics, probability516, theory, regression,
      byAdvisor('One advanced mathematics selective and one statistics selective.'), grades(POINTS),
    ]),
    major('applied-statistics', 'Applied statistics', `${ARCHIVE}/25-26-stap-dpg.pdf`, [
      calculus, linear351, statistics, probability516, theory, need('series', 'Vector calculus or time series', 3, 'MA_36200 STAT_42000', 'MA 36200 or STAT 42000.'),
      manual('regression', 'Applied regression', 'STAT 51200, which Pathway does not list. STAT 47401 counts instead only if you also major in actuarial science.'), byAdvisor('Two applied statistics selectives.'), grades(POINTS),
    ]),
    major('statistics-honors', 'Statistics honors', `${ARCHIVE}/25-26-stho-dpg.pdf`, [
      calculus12, multivariate, need('core', 'Mathematics core', 9, 'MA_35100 MA_35301 MA_43200', 'MA 35100, 35301 and 43200.'), analysis,
      need('advanced', 'Advanced calculus', 3, 'MA_36200 MA_44200', 'MA 36200 or MA 44200.'), probability516, theory, regression, byAdvisor('One introductory statistics option and one statistics selective.'),
      manual('honors', 'Honors courses', 'Three of MA 44000, MA 44200, MA 45000, STAT 51600 and STAT 51700, with a 3.5 average.'), grades(POINTS),
    ]),
    major('statistics-mathematics', 'Statistics, mathematics emphasis', `${ARCHIVE}/25-26-stma-dpg.pdf`, [
      calculus, need('core', 'Mathematics core', 9, 'MA_35100 MA_35301 MA_43200', 'MA 35100, 35301 and 43200.'), analysis, statistics, probability516, theory, regression,
      byAdvisor('One advanced mathematics selective and one statistics selective.'), grades(POINTS),
    ]),
    major('applied-physics', 'Applied physics', `${ARCHIVE}/applied-physics-f25-dpg.pdf`, [physics, thermal, physicsPlan, byAdvisor('Eight major selectives, 24 credits.'), physicsGrades]),
    major('applied-physics-honors', 'Applied physics honors', `${ARCHIVE}/applied-physics-honors-f25-dpg.pdf`, [
      physics, need('thermal', 'Thermal and statistical physics', 4, 'PHYS_41600', 'PHYS 41600.'), honorsResearch, physicsPlan, byAdvisor('Eight major selectives, 24 credits.'), physicsHonors,
    ]),
    { ...major('artificial-intelligence', 'Artificial intelligence', `${ARCHIVE}/artificial-intelligence-f25-dpg.pdf`, [
      need('core', 'Computer science core', 25, 'CS_17600 CS_18000 CS_18200 CS_24300 CS_25300 CS_37300 CS_38100 CS_47100', 'CS 17600, 18000, 18200, 24300, 25300, 37300, 38100 and 47100.'), calculus1, calculus2, calculus3, linear, probability, statistics511,
      need('psychology', 'Elementary psychology', 3, 'PSY_12000', 'PSY 12000.'), need('mind', 'Cognitive psychology or neuroscience', 3, 'PSY_20000 PSY_22200', 'PSY 20000 or PSY 22200.'),
      need('ethics', 'Ethics', 3, 'PHIL_20700 PHIL_20800', 'PHIL 20700 or PHIL 20800.'), need('philosophy', 'Philosophy of science or technology', 3, 'PHIL_22100 PHIL_32200', 'PHIL 22100 or PHIL 32200.'),
      need('selective-1', 'Computer science selectives I', 6, 'CS_43900 CS_44000 CS_47300 CS_47500', 'Two of CS 43900, 44000, 47300, 47500 and 57700. Pathway does not list CS 57700.'),
      need('selective-2', 'Computer science selective II', 3, 'CS_34800 CS_44800 CS_48300', 'One of CS 34800, 44800, 48300, 52300 or 52900. Pathway does not list CS 52300 or 52900.'),
      need('philosophy-selective', 'Philosophy selective', 3, 'PHIL_25501 PHIL_25601 PHIL_30300 PHIL_43200 PHIL_43500', 'One of PHIL 25501, 25601, 30300, 43200 or 43500.'), C,
    ]), partial: undefined },
    major('astrophysics', 'Astrophysics', `${ARCHIVE}/astrophysics-f25-dpg.pdf`, [
      need('core', 'Physics core', 31, 'PHYS_17200 PHYS_27200 PHYS_30600 PHYS_30700 PHYS_31000 PHYS_33000 PHYS_34400 PHYS_36000 PHYS_42200', 'PHYS 17200, 27200, 30600, 30700, 31000, 33000, 34400, 36000 and 42200. Take the honors sections of PHYS 17200 and 27200.'),
      need('astronomy', 'Astronomy core', 9, 'ASTR_36300 ASTR_36400 ASTR_37000', 'ASTR 36300, 36400 and 37000.'), thermal, manual('research', 'Astronomy research', `PHYS 59000 on astronomy research. ${GRADUATE}`), physicsPlan,
      byAdvisor('Three ASTR selectives and one ASTR lab selective.'), physicsGrades,
    ]),
    major('atmospheric-science', 'Atmospheric science', `${ARCHIVE}/atmospheric-science-f25-dpg.pdf`, [
      need('core', 'Atmospheric science core', 24, 'EAPS_11700 EAPS_13700 EAPS_22500 EAPS_22700 EAPS_23001 EAPS_42100 EAPS_42200 EAPS_42300 EAPS_42501', 'EAPS 11700, 13700, 22500, 22700, 23001, 42100, 42200, 42300 and 42501.'),
      need('intro', 'Introductory EAPS course', 3, /^EAPS 1\d{4}$/, 'One more EAPS course numbered 10000 to 19999.'), manual('advanced', 'Advanced atmospheric science', `EAPS 50700 and EAPS 53200. ${GRADUATE}`),
      calculus1, calculus2, calculus3, need('mathematics', 'Linear algebra and differential equations', 6, 'MA_26500 MA_26600', 'MA 26500 and MA 26600.'), chemistry1, mechanics, electricity,
      manual('selectives', 'Selectives', 'Two EAPS selectives numbered 40000 or 50000 and up, 6 credits. The list is on the Supplemental Information page of the catalog.'), eapsGrades,
    ]),
    major('biochemistry-acs', 'Biochemistry (chemistry, ACS)', `${ARCHIVE}/biochemistry-acs-f25-dpg.pdf`, [
      need('core', 'Chemistry core', 22, 'CHM_19400 CHM_24100 CHM_26500 CHM_26505 CHM_26605 CHM_29400 CHM_33901 CHM_43300 CHM_43800 CHM_49400', 'CHM 19400, 24100, 26500, 26505, 26605, 29400, 33901, 43300, 43800 and 49400.'), chemistry1, chemistry2, calculus1, calculus2,
      need('physics', 'Physics', 8, 'PHYS_17200 PHYS_27200', 'PHYS 17200 and 27200.'), need('biology', 'Cell biology', 5, 'BIOL_23100 BIOL_23200', 'BIOL 23100 and 23200.'),
      need('genetics', 'Genetics', 3, 'BIOL_24100 AGRY_32000', 'BIOL 24100 or AGRY 32000.'), need('genetics-lab', 'Genetics lab', 1, 'BIOL_24200 AGRY_32100', 'BIOL 24200 or AGRY 32100.'),
      byAdvisor('Lab selectives, including analytical and physical ones, and one upper-level selective.'), chemistryGrades,
    ]),
    major('biology', 'Biology', `${ARCHIVE}/biol-biology-f25-dpg.pdf`, [
      ...lifeScience, need('upper', 'Upper-level biology', 14, `${GROUP_A} ${GROUP_B} BIOL_43900 BIOL_44100 BIOL_44212`, `At least 14 credits that cover the intermediate, Group A, Group B, advanced and base lab requirements. Up to 3 credits of BIOL 49400 or 49900 research also count. ${TOPICS}`),
      need('intermediate', 'Intermediate biology', 2, `${INTERMEDIATE} BIOL_43800`, 'One of BIOL 32800, 36700, 38700, 41500, 41600, 42000, 43600 or 43800.', true),
      need('group-a', 'Group A selective', 2, GROUP_A, `One course from the Group A list. ${TOPICS}`, true), need('group-b', 'Group B selective', 2, GROUP_B, `One course from the Group B list. ${TOPICS}`, true), advanced, baseLab, biologyGrades,
    ]),
    major('chemical-biology', 'Chemical biology and biochemistry', `${ARCHIVE}/cbb-chemical-biology-biochemistry-f25-dpg.pdf`, [
      biology, firstLab, biologyChemistry, organic, biochemistry, need('upper', 'Upper-level biology and chemistry', 13, 'BIOL_41500 BIOL_42000 CHM_34800 CHM_37200', 'BIOL 41500, BIOL 42000, CHM 34800 and CHM 37200.'),
      need('bioanalytical', 'Bioanalytical chemistry', 3, 'BIOL_32701 CHM_32700', 'BIOL 32701 or CHM 32700, the same course under two codes.'), manual('selective-1', 'Selective I', `BIOL 51202 or CHM 56000. ${GRADUATE}`),
      need('selective-2', 'Selective II', 3, 'CHM_43800', 'One of CHM 43800, BIOL 51101 or BIOL 53601. Pathway does not list the BIOL courses.'), calculus1, calculus2, ...lifePhysics,
      manual('research', 'Research and capstone', 'At least two semesters of research in an approved lab, 2 or 3 credits, plus a 3-credit capstone in BIOL 49500 or CHM 49900.'), biologyGrades,
    ]),
    major('chemistry-acs', 'Chemistry (ACS)', `${ARCHIVE}/chemistry-acs-f25-dpg.pdf`, [
      need('core', 'Chemistry core', 25, 'CHM_19400 CHM_24100 CHM_26500 CHM_26505 CHM_26605 CHM_29400 CHM_37300 CHM_37301 CHM_37400 CHM_43300 CHM_49400', 'CHM 19400, 24100, 26500, 26505, 26605, 29400, 37300, 37301, 37400, 43300 and 49400.'),
      need('analysis', 'Quantitative analysis', 3, 'CHM_22400', 'CHM 22400.'), chemistry1, chemistry2, calculus1, calculus2, need('physics', 'Physics', 8, 'PHYS_17200 PHYS_27200', 'PHYS 17200 and 27200.'),
      byAdvisor('Lab selectives, including a 4-credit analytical one, and two upper-level selectives.'), chemistryGrades,
    ]),
    major('chemistry', 'Chemistry', `${ARCHIVE}/chemistry-chem-f25-dpg.pdf`, [
      need('core', 'Chemistry core', 23, 'CHM_19400 CHM_22404 CHM_24100 CHM_26505 CHM_26605 CHM_29400 CHM_37300 CHM_37301 CHM_37400 CHM_49400', 'CHM 19400, 22404, 24100, 26505, 26605, 29400, 37300, 37301, 37400 and 49400.'), chemistry1, chemistry2, calculus1, calculus2,
      byAdvisor('Two physics selectives, lab selectives including an analytical one, and one upper-level lecture.'), chemistryGrades,
    ]),
    major('cell-molecular-developmental-biology', 'Cell, molecular and developmental biology', `${ARCHIVE}/cmdb-cell-molecular-developmental-biology-f25-dpg.pdf`, [
      ...lifeScience, need('intermediate', 'Intermediate biology', 3, 'BIOL_41500 BIOL_42000', 'BIOL 41500 or BIOL 42000.'),
      need('selectives-1', 'Selectives I', 5, 'BIOL_36700 BIOL_41500 BIOL_42000 BIOL_48100', 'Two of BIOL 36700, 41500, 42000 and 48100. A course counts for only one requirement.'),
      manual('selective-2', 'Selective II', `One of BIOL 51600, 51606, 55101 or approved BIOL 59500 topics. ${GRADUATE}`),
      need('selective', 'Biology selective', 2, 'BIOL_32101 BIOL_38700 BIOL_41600 BIOL_41919 BIOL_43600 BIOL_43800 BIOL_44400 BIOL_47800 BIOL_48100 BIOL_48300 BCHM_43400', `One course from the biology selective list. ${TOPICS}`), baseLab, biologyGrades,
    ]),
    major('computer-science', 'Computer science', `${ARCHIVE}/computer-science-f25-dpg.pdf`, [computing, calculus1, calculus2, calculus3, linear, statistics511, track, C]),
    major('computer-science-honors', 'Computer science honors', `${ARCHIVE}/computer-science-honors-f25-dpg.pdf`, [
      computing, calculus1, calculus2, calculus3, linear351, statistics511,
      need('mathematics', 'Mathematics or statistics selective', 3, 'MA_34100 MA_35301 MA_36200 MA_36600 MA_38500 MA_41600 MA_42100 MA_44000 MA_45000 MA_45300 STAT_41600 STAT_41700', 'One course from the approved list. MA 51800, MA 51900, STAT 51200, STAT 51600, STAT 51700 and STAT 51900 also count, but Pathway does not list them.'),
      need('systems', 'Systems and algorithms', 9, 'CS_35200 CS_35400 CS_38100 ECE_27000', 'Three of CS 35200, CS 35400, CS 38100 and ECE 27000. These can also count toward your track.'), need('project', 'Honors research project', 3, 'CS_49700', 'CS 49700.'),
      manual('honors', 'Honors seminar and graduate course', 'CS 39700, which has no credits, and one CS course numbered 50000 or up, which Pathway does not list.'), track,
      grades('At least 3.25 overall and 3.6 in computer science and required honors courses. Every required course, track course and the courses you need before them takes a C or better.'),
    ]),
    major('data-science-computer-science', 'Data science (computer science)', `${ARCHIVE}/dscs-f25-dpg.pdf`, [
      dataCore, dataScience, calculus1, calculus2, calculus3, linear351, dataStatistics, dataSelectives, need('statistics-selective', 'Statistics selective', 3, 'STAT_42000 MA_43200', `STAT 42000 or MA 43200. ${MORE_STATISTICS}`), ethics, capstone, C,
    ]),
    major('data-science-mathematics', 'Data science (mathematics)', `${ARCHIVE}/dsma-f25-dpg.pdf`, [
      need('core', 'Computer science core', 11, 'CS_18000 CS_18200 CS_38003 CS_25300', 'CS 18000, 18200, 38003 and 25300.'), dataScience, calculus1, calculus2, calculus3,
      need('mathematics', 'Mathematics core', 12, 'MA_35100 MA_37500 MA_42100 MA_43200', 'MA 35100, 37500, 42100 and 43200.'), analysis, probability, need('statistics', 'Statistics', 6, 'STAT_35500 STAT_41700', 'STAT 35500 and 41700.'),
      need('learning', 'Machine learning', 3, 'CS_37300 MA_37400', 'CS 37300 or MA 37400. You need CS 37300 before CS 44000 and CS 44100.'), need('systems', 'Information systems or signals', 3, 'CS_34800 MA_34900', 'CS 34800 or MA 34900.'),
      need('computing-selective', 'Computer science selective', 3, 'CS_31400 CS_38100 CS_44000 CS_47100 CS_47500', 'One of CS 31400, 38100, 44000, 47100 or 47500.'), need('mathematics-selective', 'Mathematics selective', 3, 'MA_42800 MA_44200', 'MA 42800 or MA 44200.'), ethics, capstone, C,
    ]),
    major('data-science-statistics', 'Data science (statistics)', `${ARCHIVE}/dsst-f25-dpg1.pdf`, [
      dataCore, dataScience, calculus1, calculus2, calculus3, linear351, dataStatistics, dataSelectives, need('statistics-selective', 'Statistics selective', 3, 'STAT_41800 STAT_42000 MA_43200', `One of STAT 41800, STAT 42000 or MA 43200. ${MORE_STATISTICS}`), ethics, capstone, C,
    ]),
    major('ecology-evolution', 'Ecology, evolution and environmental biology', `${ARCHIVE}/eeeb-ecology-evolution-environmental-biology-f25-dpg.pdf`, [
      ...lifeScience, need('intermediate', 'Intermediate biology', 2, `${INTERMEDIATE} BIOL_43800`, 'One of BIOL 32800, 36700, 38700, 41500, 41600, 42000, 43600 or 43800.'), manual('ecology', 'Ecology and evolution', `BIOL 58000, BIOL 58601 and the lab BIOL 58602. ${GRADUATE}`),
      need('selective-1', 'Ecology selective I', 3, 'BIOL_41919', 'BIOL 41919, a BIOL 49500 topic on biodiversity and museum research, or one of BIOL 52905, 58210, 58215, 58705, 59100 or 59200. Only BIOL 41919 is checked here.'),
      need('selective-2', 'Ecology selective II', 2, 'BIOL_32101 BIOL_41919 BIOL_43800 BIOL_43900 BIOL_48300 BTNY_30200 BTNY_30500 FNR_30500 FNR_44700', `One course from the second ecology list. A course counts for only one requirement. The guide also lists CE 35000, which the current course list no longer has. ${TOPICS}`), biologyGrades,
    ]),
    major('environmental-geoscience', 'Environmental geoscience', `${ARCHIVE}/environmental-geoscience-f25-dpg-science-core.pdf`, [
      need('core', 'Geoscience core', 13, 'EAPS_11800 EAPS_13700 EAPS_20000 EAPS_22500 EAPS_31500', 'EAPS 11800, 13700, 20000, 22500 and 31500.'), need('mineralogy', 'Mineralogy', 3, 'EAPS_24300', 'EAPS 24300.'), need('earth', 'Earth or environmental science', 3, 'EAPS_10900 EAPS_12500', 'EAPS 10900 or EAPS 12500.'),
      need('soil', 'Soil science', 3, 'AGRY_25500', 'AGRY 25500.'), need('systems', 'Environmental engineering systems', 3, 'EEE_36000', 'EEE 36000.'), need('engineering', 'Engineering geology or sustainability', 3, 'EAPS_38500 EEE_35500', 'EAPS 38500 or EEE 35500.'),
      need('policy', 'Resource economics or policy', 3, 'AGEC_20400 POL_22300', 'AGEC 20400 or POL 22300.'), need('mapping', 'Geographic information', 3, 'FNR_21000', 'FNR 21000 or ASM 54000. Pathway does not list ASM 54000.'),
      need('experience', 'Research or internship', 3, 'EAPS_49700 EAPS_41900', 'EAPS 49700 or EAPS 41900. You need permission from an instructor.'), chemistry1, chemistry2, need('analysis', 'Quantitative analysis', 3, 'CHM_22404', 'CHM 22404.'), calculus1, calculus2,
      need('physics', 'Physics', 4, 'PHYS_22000 PHYS_17200', 'PHYS 22000 or PHYS 17200.'), manual('selectives', 'Environmental selectives', 'Three courses, 9 credits. The list is on the Supplemental Information page of the catalog.'), eapsGrades,
    ]),
    major('genetics', 'Genetics', `${ARCHIVE}/gntc-genetics-f25-dpg.pdf`, [
      ...lifeScience, need('intermediate', 'Intermediate biology', 2, INTERMEDIATE, 'One of BIOL 32800, 36700, 38700, 41500, 41600, 42000 or 43600.'), need('genetics', 'Genetics core', 4, 'BIOL_44100 BIOL_48100', 'BIOL 44100 and 48100.'),
      manual('selective-1', 'Genetics selective I', `One of BIOL 51600, 51606, 54100, 55101, 58000, 58215, an approved BIOL 59500 topic or BCHM 52100. ${GRADUATE}`),
      need('selective-2', 'Genetics selective II', 3, 'BIOL_41919 BIOL_43800 BIOL_44400 BIOL_47800', `One of BIOL 41919, 43800, 44400 or 47800, or a second course from selective I. AGRY 53000 also counts. ${TOPICS}`), baseLab, biologyGrades,
    ]),
    major('geology-geophysics', 'Geology and geophysics', `${ARCHIVE}/geology-geophysics-f25-dpg-science-core1.pdf`, [
      need('core', 'Geology core', 30, 'EAPS_11800 EAPS_13700 EAPS_24300 EAPS_30900 EAPS_35200 EAPS_35300 EAPS_35400 EAPS_47400 EAPS_47500', 'EAPS 11800, 13700, 24300, 30900, 35200, 35300, 35400 and 47400, and field camp, EAPS 47500.'),
      need('petrology', 'Petrology', 3, 'EAPS_34400', 'EAPS 34400.'), need('history', 'Earth through time', 3, 'EAPS_11200 EAPS_31900', 'EAPS 11200 or EAPS 31900.'), chemistry1, chemistry2, calculus1, calculus2, need('physics-1', 'Physics I', 4, 'PHYS_17200 PHYS_22000', 'PHYS 17200 or PHYS 22000.'),
      need('physics-2', 'Physics II', 4, 'PHYS_27200 PHYS_22100 PHYS_24100 PHYS_25200', 'PHYS 27200, PHYS 22100, or PHYS 24100 with PHYS 25200.'),
      manual('selectives', 'Professional and science electives', 'Two EAPS professional electives and two science or engineering electives, 12 credits. The lists are on the Supplemental Information page of the catalog.'), eapsGrades,
    ]),
    major('health-disease', 'Health and disease', `${ARCHIVE}/hlds-health-and-disease-f25-dpg.pdf`, [
      ...lifeScience, need('upper', 'Anatomy, physiology and microbiology', 13, 'BIOL_20300 BIOL_20400 BIOL_43800 BIOL_43900', 'BIOL 20300, 20400, 43800 and 43900.'),
      need('disease', 'Health and disease selective', 3, 'BIOL_41600', 'BIOL 41600 or BIOL 53700. Pathway does not list BIOL 53700.'),
      need('selectives', 'Biology selectives', 5, 'BIOL_32101 BIOL_32800 BIOL_36700 BIOL_38700 BIOL_41500 BIOL_41600 BIOL_41919 BIOL_42000 BIOL_43600 BIOL_44400 BIOL_44600 BIOL_47800 BIOL_48100 BIOL_48300 BCHM_43400 HORT_30100', `Two courses from the biology selective list. A set of 2 or 3 research or lab credits can take the place of one. ${TOPICS}`), advanced,
      need('professional', 'Pre-professional selective', 3, 'ANTH_21200 ANTH_34000 HIST_36305 HIST_47005 PHIL_27000 PHIL_28000 PUBH_40000 PUBH_40500 SOC_27500 SOC_35200 SOC_37400 SOC_46100', 'One course from the pre-professional list. It cannot also count for general education or for culture and diversity.'), biologyGrades,
    ]),
    major('microbiology', 'Microbiology', `${ARCHIVE}/micr-microbiology-f25-dpg.pdf`, [
      ...lifeScience, need('microbiology', 'Microbiology core', 5, 'BIOL_43800 BIOL_43900', 'BIOL 43800 and 43900.'), manual('physiology', 'Bacterial physiology', `BIOL 52900. ${GRADUATE}`),
      need('selectives', 'Microbiology selectives', 8, 'BIOL_41600 BIOL_41919 BIOL_44600 BIOL_47800 FS_37200', 'Three courses from the microbiology list. BIOL 53300, 54100, 54900, some BIOL 59500 topics and FS 58100 also count, but Pathway does not list them.'), biologyGrades,
    ]),
    major('neurobiology-physiology', 'Neurobiology and physiology', `${ARCHIVE}/nrph-neurobiology-physiology-f25-dpg.pdf`, [
      ...lifeScience, need('physiology', 'Physiology', 4, 'BIOL_32800', 'BIOL 32800.'),
      need('selectives', 'Neurobiology and physiology selectives', 6, 'BIOL_43600', 'Two of BIOL 43600, 51099, 53800, 56200 and 57340. Pathway lists only BIOL 43600, so the other course is not counted here.'),
      need('selective', 'Biology selective', 2, 'BIOL_20400 BIOL_32101 BIOL_36700 BIOL_38700 BIOL_41500 BIOL_41600 BIOL_41919 BIOL_42000 BIOL_43600 BIOL_43800 BIOL_44400 BIOL_47800 BIOL_48100 BIOL_48300 BCHM_43400', `One course from the biology selective list. A course counts for only one requirement. ${TOPICS}`), advanced,
      manual('base-lab', 'Base lab', 'BIOL 32800 covers the lab course. Experiment design and data analysis still need approved courses or research.'), biologyGrades,
    ]),
    major('physics', 'Physics', `${ARCHIVE}/physics-f25-dpg.pdf`, [
      physics, calculus3, thermal, need('selective', 'PHYS or ASTR selective', 3, /^(PHYS|ASTR) [34]\d{4}$/, 'One more PHYS or ASTR course numbered 30000 or up.'), advancedLab,
      manual('selectives', 'Science or engineering selectives', 'Two courses numbered 30000 or up, 6 credits. Your statistics and great issues courses can count here.'), manual('foundation', 'Chemistry and calculus', `${CHEMISTRY}, and Calculus I and II. The guide does not name the calculus courses.`), physicsGrades,
    ]),
    major('physics-honors', 'Physics honors', `${ARCHIVE}/physics-honors-f25-dpg.pdf`, [
      physics, need('honors', 'Honors physics', 11, 'PHYS_41100 PHYS_41600 PHYS_43100 PHYS_46100', 'PHYS 41100, 41600, 43100 and 46100.'), advancedLab, honorsResearch, physicsPlan,
      manual('selectives', 'Selectives', 'Two PHYS or ASTR courses numbered 50000 or up, and two science or engineering courses numbered 30000 or up.'), physicsHonors,
    ]),
    major('planetary-sciences', 'Planetary sciences', `${ARCHIVE}/planetary-f25-dpg-science-core.pdf`, [
      need('core', 'Planetary science core', 23, 'EAPS_10500 EAPS_11800 EAPS_13700 EAPS_20500 EAPS_24300 EAPS_35300 EAPS_35400 EAPS_40000', 'EAPS 10500, 11800, 13700, 20500, 24300, 35300 and 35400, and the capstone, EAPS 40000.'), calculus1, calculus2,
      need('mathematics', 'Advanced mathematics', 8, 'MA_26100 MA_26200', 'MA 26100 and 26200.'), chemistry1, chemistry2, mechanics, electricity,
      manual('selectives', 'Selectives', 'One EAPS selective and four planetary science or skills selectives. The lists are on the Supplemental Information page of the catalog.'), eapsGrades,
    ]),
    major('biology-education', 'Science education, biology', `${ARCHIVE}/sied-bied-25-26-dpg.pdf`, [
      biology, firstLab, biologyChemistry, organic, biologyStatistics, byAdvisor('Two physics selectives, an intermediate biology selective, a Group A and a Group B selective, a biology selective numbered 50000 or up, a base lab and Calculus I and II.'),
      ...education('EDCI_20500:2 EDST_20010:1 EDCI_28550:3 EDCI_37001:3 EDPS_20001:1 EDPS_23500:2 EDPS_24001:2 EDPS_24800:1 EDPS_26501:2 EDPS_36201:2 EDCI_27000:1 EDCI_30900:1 EDPS_32700:1 EDPS_43010:2 EDCI_49800:12'), secondaryScience,
      manual('teaching', 'Teaching biology', 'EDCI 42100. The current course list does not have this number, so ask your advisor what replaces it.'), pathway,
      grades('Courses you need before the teaching courses take a C- or better. Check the grades needed for a teaching license with your advisor.'),
    ]),
    major('chemistry-education', 'Science education, chemistry', `${ARCHIVE}/sied-ched-f25-dpg.pdf`, [
      need('core', 'Chemistry core', 14, 'CHM_19400 CHM_22404 CHM_24100 CHM_26505 CHM_26605', 'CHM 19400, 22404, 24100, 26505 and 26605.'), chemistry1, chemistry2, calculus1, calculus2,
      byAdvisor('Two physics options, and lab, physical, analytical, biochemistry and upper-level chemistry selectives.'),
      ...education('EDCI_20500:2 EDST_20010:1 EDCI_28500:2 EDCI_35000:1 EDCI_20002:1 EDPS_20001:1 EDCI_37001:2 EDPS_23500:2 EDPS_24000:1 EDPS_24800:1 EDPS_26501:2 EDPS_36201:2 EDCI_27000:1 EDCI_30900:1 EDPS_32700:1 EDPS_43010:2 EDCI_49800:12'), secondaryScience,
      manual('teaching', 'Teaching physical science', 'EDCI 42400. The current course list does not have this number, so ask your advisor what replaces it.'), chemistryGrades,
    ]),
    major('physics-education', 'Science education, physics', `${ARCHIVE}/sied-phed-25-26-dpg.pdf`, [
      physics, calculus1, calculus2, calculus3, chemistry1, need('chemistry-2', 'General chemistry II', 4, 'CHM_12600 CHM_13600 CHM_11610 CHM_11620', 'CHM 12600, CHM 13600, or CHM 11610 with CHM 11620.'), need('statistics', 'Statistics', 3, 'STAT_30100', 'STAT 30100.'),
      need('selective', 'PHYS or ASTR selective', 2, /^(PHYS|ASTR) 3\d{4}$/, 'One more PHYS or ASTR course numbered 30000 to 39999.'), advancedLab,
      ...education('EDCI_20500:2 EDST_20010:1 EDCI_28550:3 EDCI_37001:3 EDPS_20001:1 EDPS_23500:2 EDPS_24001:2 EDPS_26501:2 EDPS_36201:2 EDCI_27000:1 EDCI_30900:1 EDPS_32700:1 EDPS_43010:1 EDCI_49800:12'), secondaryScience,
      manual('teaching', 'Teaching physical science', 'EDCI 42400. The current course list does not have this number, so ask your advisor what replaces it.'), pathway,
      grades('No grade below C and an average of 3.0 in professional education courses. Average at least 2.5 in physics concentration courses and overall.'),
    ]),
    major('interdisciplinary-biology', 'Interdisciplinary science, biology', `${CURRENT}/25-26-idsc-biol-dpg.pdf`, [
      need('core', 'Biology core', 12, 'BIOL_23100 BIOL_23200 BIOL_24100 BIOL_24200 BIOL_28600', 'BIOL 23100, 23200, 24100, 24200 and 28600.'), anyStatistics('STAT 35000, 35500, 50300 or 51100. Pathway does not list STAT 50300 or 51100.'),
      sciences('Calculus I and II, a required chemistry course, and selectives in general chemistry, biology, physics and Earth, atmospheric and planetary sciences.'), support, interdisciplinaryGrades,
    ]),
    major('interdisciplinary-chemistry', 'Interdisciplinary science, chemistry', `${CURRENT}/25-26-idsc-chm-dpg.pdf`, [
      need('core', 'Chemistry core', 7, 'CHM_24100 CHM_37200', 'CHM 24100 and 37200.'), anyStatistics('STAT 30100, 35000, 35500, 50300 or 51100. Pathway does not list STAT 50300 or 51100.', 'STAT_30100 STAT_35000 STAT_35500'),
      sciences('Calculus I and II, organic chemistry I and II with labs, and selectives in general chemistry, biology, physics and Earth, atmospheric and planetary sciences.'), support, interdisciplinaryGrades,
    ]),
    major('interdisciplinary-computer-science', 'Interdisciplinary science, computer science', `${CURRENT}/25-26-idsc-cs-dpg.pdf`, [
      need('core', 'Computer science core', 17, 'CS_18000 CS_18200 CS_24000 CS_25000 CS_25100', 'CS 18000, 18200, 24000, 25000 and 25100.'), need('elective', '30000-level elective', 3, /^CS 3\d{4}$/, 'One CS course numbered 30000 to 39999.'), calculus1, calculus2,
      anyStatistics('STAT 35000, 35500 or 51100. Pathway does not list STAT 51100.'), sciences(`${OTHERS}, and two in physics.`), support, interdisciplinaryGrades,
    ]),
    major('interdisciplinary-earth-science', 'Interdisciplinary science, Earth, atmospheric and planetary sciences', `${CURRENT}/25-26-idsc-eaps-dpg.pdf`, [
      need('geology', 'Physical geology', 3, 'EAPS_11100', 'EAPS 11100.'), need('atmosphere', 'Atmospheric science', 3, 'EAPS_22100 EAPS_22500', 'EAPS 22100 or EAPS 22500.'), need('atmosphere-lab', 'Atmospheric science lab', 1, 'EAPS_23000', 'EAPS 23000.'),
      need('second', 'EAPS 11200 or 20000 level', 3, /^EAPS (11200|2\d{4})$/, 'EAPS 11200, or one more EAPS course numbered 20000 to 29999.'), need('upper', '30000-level EAPS', 9, /^EAPS 3\d{4}$/, 'Three EAPS courses numbered 30000 to 39999.'), calculus1, calculus2,
      anyStatistics('STAT 35000, 35500, 50300 or 51100. Pathway does not list STAT 50300 or 51100.'), sciences('Selectives in general chemistry and biology, and two in physics.'), support, interdisciplinaryGrades,
    ]),
    major('interdisciplinary-mathematics', 'Interdisciplinary science, mathematics', `${CURRENT}/25-26-idsc-math-dpg.pdf`, [
      calculus1, calculus2, calculus3, linear351, need('equations', 'Differential equations', 3, 'MA_36600 MA_26200', 'MA 36600 or MA 26200.'), need('proof', 'Algebra or analysis', 3, 'MA_45300 MA_45000 MA_34100 MA_44000', 'One of MA 45300, 45000, 34100 or 44000.'),
      need('elective', 'Mathematics elective', 3, /^MA [34]\d{4}$/, 'One more MA course numbered 30000 or up.'), anyStatistics('STAT 35000, 35500 or 50300. Pathway does not list STAT 50300.'), sciences(`${OTHERS}, and two in physics.`), support, interdisciplinaryGrades,
    ]),
    major('interdisciplinary-physics', 'Interdisciplinary science, physics', `${CURRENT}/25-26-idsc-phys-dpg.pdf`, [
      mechanics, electricity, need('modern', 'Modern physics', 3, 'PHYS_34200 PHYS_34400', 'PHYS 34200 or PHYS 34400.'), need('upper', 'Upper-level physics', 6, /^PHYS [34]\d{4}$/, 'Two more PHYS courses numbered 30000 or up.'), calculus1, calculus2, multivariate,
      anyStatistics('STAT 30100, 35000, 35500, 50300 or 51100. Pathway does not list STAT 50300 or 51100.', 'STAT_30100 STAT_35000 STAT_35500'), sciences(`${OTHERS}.`), support, interdisciplinaryGrades,
    ]),
    major('interdisciplinary-statistics', 'Interdisciplinary science, statistics', `${CURRENT}/25-26-idsc-stat-dpg.pdf`, [
      calculus1, calculus2, statistics, need('option', 'Calculus or statistics option', 3, 'MA_26100 STAT_41700', 'One of MA 26100, STAT 41700, 51300 or 51400. Pathway does not list STAT 51300 or 51400.'),
      need('probability', 'Probability', 3, 'STAT_22500 STAT_31100 STAT_41600', 'One of STAT 22500, 31100, 41600 or 51600. Pathway does not list STAT 51600.'), manual('applied', 'Applied statistics', `STAT 51200, and STAT 51300 or 51400. ${GRADUATE}`),
      sciences(`${OTHERS}, and two in physics.`), support, interdisciplinaryGrades,
    ]),
  ]
}
