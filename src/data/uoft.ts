import type { Attempt, Degree, Program, ProgramKind, Requirement, University } from '../domain/types'
import { courses as read, listed, programs as more, rules, sections, suppliedPrograms, type Raw, type RawPrograms, type Supplied } from './load'
import data from './uoft-courses.json' with { type: 'json' }
import imported from './uoft-programs.json' with { type: 'json' }
import list from './supplied.json' with { type: 'json' }

// Courses, sections, seats and instructors come from scripts/import-data.mjs. Requirements below are read from the calendar by hand:
// https://artsci.calendar.utoronto.ca/hbahbsc-requirements, /bcom-requirements and /search-programs (2026-27), checked 2026-12-29.
const raw = data as unknown as Raw
const ARTSCI = 'uoft-artsci'
const ROTMAN = 'uoft-rotman'
const BREADTH = ['Creative and cultural representations', 'Thought, belief and behaviour', 'Society and its institutions', 'Living things and their environment', 'Physical and mathematical universes']

const others = listed('uoft', {
  mississauga: 'UofT Mississauga', scarborough: 'UofT Scarborough', engineering: 'Applied Science & Engineering', architecture: 'Architecture, Landscape and Design', kinesiology: 'Kinesiology & Physical Education', music: 'Faculty of Music', information: 'Faculty of Information',
})
// Seminars numbered 190 to 199: https://artsci.calendar.utoronto.ca/section/First-Year-Foundations
const courses = read(raw, (code) => (/^(RSM|MGT)/.test(code) ? ROTMAN : ARTSCI), (code) => `https://artsci.calendar.utoronto.ca/course/${code.toLowerCase()}`, others, {
  schools: [ROTMAN], text: 'Enrolment is restricted to certain students, mostly in Rotman Commerce. See who can enrol in Timetable Builder.',
}, /^[A-Z]{3}19\d/)
const { need, manual } = rules(courses.filter((c) => c.school === ARTSCI || c.school === ROTMAN))

const general = (upper: Requirement[] = []): Requirement[] => [
  { id: 'total', label: 'Total credits', kind: 'credits', need: 20, match: {}, shared: true, text: '20.0 credits, at least 10.0 of them from the Faculty of Arts & Science.' },
  { id: 'second', label: 'Credits above first year', kind: 'credits', need: 13, match: { minLevel: 200 }, shared: true, text: 'At least 13.0 credits at the 200 level or higher.' },
  { id: 'upper', label: 'Upper-level credits', kind: 'credits', need: 6, match: { minLevel: 300 }, shared: true, text: 'At least 6.0 credits at the 300 level or higher.' },
  ...upper,
  { id: 'breadth', label: 'Breadth', kind: 'spread', groups: BREADTH, each: 1, count: 4, alt: { full: 3, half: 2 },
    text: '1.0 credit in 4 of the 5 breadth categories, or 1.0 credit in 3 categories and 0.5 in each of the other 2.' },
  manual('gpa', 'Minimum GPA', 'A cumulative GPA of at least 1.85 when you graduate. Pathway does not calculate it.'),
]
const limits: Degree['limits'] = [
  { id: 'designator', label: 'Credits in one subject', max: 15, perDept: true, text: 'At most 15.0 credits with the same three-letter course code count toward the 20.0.' },
]

const CALCULUS = 'MAT133Y1 MAT130H1 MAT135H1 MAT136H1 MAT148H1 MAT149H1 MAT137Y1 MAT158H1 MAT159H1 MAT157Y1'
const PROOFS = CALCULUS.replace('MAT133Y1 ', '')
const calculus = need('calculus', 'Calculus', 1, CALCULUS, 'One full first-year calculus sequence: MAT133Y1, MAT137Y1, MAT157Y1, or two matching half courses such as MAT135H1 and MAT136H1.')
const strictCalculus = need('calculus', 'Calculus', 1, PROOFS, 'One full first-year calculus sequence: MAT137Y1, MAT157Y1, or two matching half courses such as MAT135H1 and MAT136H1. MAT133Y1 does not count.')
const economics = need('intro', 'First-year economics', 1, 'ECO101H1 ECO102H1 ECO105Y1', 'ECO101H1 and ECO102H1, or ECO105Y1.')
const micro = need('micro', 'Intermediate microeconomics', 1, 'ECO200Y1 ECO204Y1 ECO206Y1', 'One of ECO200Y1, ECO204Y1 or ECO206Y1.')
const macro = need('macro', 'Intermediate macroeconomics', 1, 'ECO202Y1 ECO208Y1 ECO209Y1', 'One of ECO202Y1, ECO208Y1 or ECO209Y1.')
const multivariable = 'MAT235H1 MAT236H1 MAT235Y1 MAT237Y1 MAT257Y1'
const inquiry = manual('inquiry', 'Integrative, inquiry-based activity', 'One of the courses the department lists for this, such as CSC301H1, CSC318H1 or CSC490H1, or the internship stream.')
const alone = (area: string) => manual('single', 'One program per area', `You can complete only one ${area} program, so a specialist, major and minor in it can't be combined.`)

const RSM_CORE = 'RSM219H1 RSM222H1 RSM230H1 RSM250H1 RSM260H1 RSM270H1'
const commerce = (core: Requirement[]): Requirement[] => [
  need('management', 'Introduction to management', 0.5, 'RSM100H1 MGT100H1', 'RSM100H1 or MGT100H1.'),
  need('intro', 'First-year economics', 1, 'ECO101H1 ECO102H1', 'ECO101H1 and ECO102H1.'), calculus,
  need('micro', 'Intermediate microeconomics', 1, 'ECO204Y1 ECO206Y1', 'ECO204Y1 or ECO206Y1.'),
  need('statistics', 'Statistics', 1, 'ECO220Y1 ECO227Y1 STA220H1 STA255H1 STA237H1 STA238H1 STA257H1 STA261H1', 'ECO220Y1, ECO227Y1, or one matching pair: STA220H1 and STA255H1, STA237H1 and STA238H1, or STA257H1 and STA261H1.'),
  ...core,
  { id: 'rsm', label: 'Management credits', kind: 'credits', need: 8, match: { school: ROTMAN }, shared: true, text: 'At least 8.0 credits in RSM courses. MGT100H1 counts as one of them.' },
  { id: 'other', label: 'Credits outside management', kind: 'credits', need: 8, match: { school: ARTSCI }, shared: true, text: 'At least 8.0 credits in courses that are not RSM.' },
]

const CLUSTER_A = 'JLP315H1 PSY311H1 PSY312H1 PSY313H1 PSY316H1 PSY319H1 PSY320H1 PSY321H1 PSY322H1 PSY323H1 PSY324H1 PSY326H1 PSY328H1 PSY329H1 PSY330H1 PSY331H1 PSY332H1 PSY333H1 PSY336H1 PSY337H1 PSY339H1 PSY341H1 PSY342H1 PSY343H1 PSY349H1 PSY410H1 PSY414H1 PSY417H1 PSY420H1 PSY421H1 PSY422H1 PSY424H1 PSY425H1 PSY426H1 PSY427H1 PSY428H1 PSY430H1 PSY435H1 PSY440H1 PSY450H1 PSY455H1'
const CLUSTER_B = 'JLP374H1 JLP471H1 PSY312H1 PSY316H1 PSY359H1 PSY360H1 PSY362H1 PSY369H1 PSY370H1 PSY371H1 PSY372H1 PSY378H1 PSY379H1 PSY380H1 PSY389H1 PSY390H1 PSY395H1 PSY396H1 PSY397H1 PSY450H1 PSY455H1 PSY460H1 PSY470H1 PSY471H1 PSY473H1 PSY475H1 PSY480H1 PSY490H1 PSY492H1 PSY493H1 PSY494H1 PSY495H1 PSY496H1 PSY497H1'
const RELATED = 'ANT331H1 ANT442H1 BIO120H1 BIO130H1 BIO220H1 BIO270H1 BIO271H1 COG250Y1 COG260H1 COG341H1 COG342H1 COG343H1 ECO316H1 ECO326H1 ECO423H1 HMB200H1 HMB300H1 HMB310H1 HMB320H1 HPS110H1 HPS120H1 HPS200H1 LIN101H1 LIN102H1 LIN200H1 PCL200H1 PHL240H1 PHL243H1 PHL244H1 PHL319H1 PHL340H1 PHL342H1 PHL383H1 PSL201Y1 PSL300H1 RSM260H1 RSM353H1 SOC213H1 SOC363H1 VIC106H1 VIC206H1'
const psychology = need('intro', 'Introductory psychology', 0.5, 'PSY100H1', 'PSY100H1.')
const psychStats = need('statistics', 'Statistics', 0.5, 'PSY201H1 ECO220Y1 EEB225H1 GGR270H1 IRW220H1 POL222H1 SOC202H1 STA220H1 STA238H1 STA248H1 STA288H1', 'PSY201H1, or one of the statistics courses the department accepts, such as STA220H1 or ECO220Y1.')

const program = (id: string, name: string, kind: ProgramKind, schools: string[], code: string, requirements: Requirement[]): Program =>
  ({ id: `uoft-${id}`, name, kind, schools, requirements, source: { url: `https://artsci.calendar.utoronto.ca/program/${code.toLowerCase()}`, date: '2026-12-29' } })
const BOTH = [ARTSCI, ROTMAN]

const programs: Program[] = [
  program('economics', 'Economics major', 'major', BOTH, 'ASMAJ1478', [
    economics, calculus, micro, macro,
    need('methods', 'Statistics', 1, 'ECO220Y1 ECO227Y1 STA237H1 STA238H1 STA247H1 STA248H1 STA257H1 STA261H1', 'ECO220Y1, ECO227Y1, or one matching pair: STA237H1 and STA238H1, STA247H1 and STA248H1, or STA257H1 and STA261H1. STA220H1 and STA255H1 are not accepted.'),
    need('fourth', '400-level economics', 0.5, /^ECO4/, 'At least 0.5 credit in a 400-level ECO course.'),
    need('electives', 'Upper-level economics', 1.5, /^ECO[34]/, '1.5 credits from ECO courses at the 300 level or higher.'),
    alone('Economics'),
  ]),
  program('economics-specialist', 'Economics specialist', 'specialist', [ARTSCI], 'ASSPE1478', [
    need('intro', 'First-year economics', 1, 'ECO101H1 ECO102H1', 'ECO101H1 and ECO102H1.'), strictCalculus,
    need('micro', 'Microeconomic theory', 1, 'ECO206Y1', 'ECO206Y1.'), need('macro', 'Macroeconomic theory', 1, 'ECO208Y1', 'ECO208Y1.'),
    need('methods', 'Statistics', 1, 'ECO220Y1 ECO227Y1 STA257H1 STA261H1', 'ECO220Y1, ECO227Y1, or both STA257H1 and STA261H1.'),
    need('advanced', 'Advanced theory and econometrics', 1.5, 'ECO325H1 ECO326H1 ECO375H1', 'ECO325H1, ECO326H1 and ECO375H1.'),
    need('fourth', '400-level economics', 1, /^ECO4/, '1.0 credit from 400-level ECO courses.'),
    need('electives', 'Upper-level economics', 4.5, /^ECO([34]|210)/, '4.5 credits from ECO courses at the 300 level or higher. ECO210H1 may replace one 0.5 credit.'),
    alone('Economics'),
  ]),
  program('economics-minor', 'Economics minor', 'minor', BOTH, 'ASMIN1478', [
    economics, calculus, micro, need('electives', 'Upper-level economics', 1, /^ECO[34]/, '1.0 credit from ECO courses at the 300 level or higher.'), alone('Economics'),
  ]),
  program('cs', 'Computer science major', 'major', BOTH, 'ASMAJ1689', [
    need('programming', 'First-year computer science', 1.5, 'CSC108H1 CSC148H1 CSC165H1 CSC240H1 CSC110Y1 CSC111H1', 'CSC108H1, CSC148H1 and CSC165H1 (or CSC240H1), or CSC110Y1 and CSC111H1. Students who may skip CSC108H1 do not need to replace it.'),
    strictCalculus,
    need('software', 'Software design', 0.5, 'CSC207H1', 'CSC207H1.'), need('theory', 'Theory of computation', 0.5, 'CSC236H1 CSC240H1', 'CSC236H1 or CSC240H1.'),
    need('systems', 'Computer organization', 0.5, 'CSC258H1', 'CSC258H1.'), need('structures', 'Data structures', 0.5, 'CSC263H1 CSC265H1', 'CSC263H1 or CSC265H1.'),
    need('statistics', 'Statistics', 0.5, 'STA247H1 STA237H1 STA255H1 STA257H1', 'One of STA247H1, STA237H1, STA255H1 or STA257H1.'),
    need('later', 'Later-year courses', 3, /^(CSC(209|[34])|CSC299|MAT(223|240|235|236|237|257|[34])|STA(248|238|261|[34])|BCB)(?!.*(MAT329|MAT390|MAT391))/, '3.0 credits from the department lists: CSC209H1, upper-level CSC courses, and some math and statistics. Limits apply to project courses and to overlapping pairs such as CSC311H1 and STA314H1.'),
    need('upper', 'Upper-level computer science', 2, /^CSC[34]/, 'Within the later-year courses, at least 2.0 credits of CSC at the 300 or 400 level.', true),
    need('fourth', '400-level computer science', 0.5, /^CSC4/, 'Within the later-year courses, at least 0.5 credit of CSC at the 400 level.', true),
    inquiry, alone('Computer Science'),
  ]),
  program('cs-minor', 'Computer science minor', 'minor', BOTH, 'ASMIN1689', [
    need('programming', 'First-year computer science', 1.5, 'CSC108H1 CSC148H1 CSC165H1 CSC240H1 CSC110Y1 CSC111H1', 'CSC108H1, CSC148H1 and CSC165H1 (or CSC240H1), or CSC110Y1 and CSC111H1. If you skip CSC108H1, take 0.5 credit more below.'),
    need('software', 'Software design', 0.5, 'CSC207H1', 'CSC207H1.'), need('theory', 'Theory of computation', 0.5, 'CSC236H1 CSC240H1', 'CSC236H1 or CSC240H1.'),
    need('more', 'More computer science', 1.5, /^CSC[234]/, '1.5 to 2.0 credits of CSC at the 200 level or higher, to reach 4.0 in total. At most 1.5 credits can be at the 300 and 400 level.'),
    need('upper', 'Upper-level computer science', 1, /^CSC[34]/, 'At least 1.0 credit of the program at the 300 level or higher.', true), alone('Computer Science'),
  ]),
  program('statistics', 'Statistics major', 'major', BOTH, 'ASMAJ2289', [
    need('reasoning', 'Introduction to statistical reasoning', 0.5, 'STA130H1', 'STA130H1 in first year. Later, replace it with an extra 300- or 400-level STA course.'),
    need('programming', 'Programming', 0.5, 'CSC108H1 CSC110Y1 CSC111H1 CSC148H1', 'One of CSC108H1, CSC110Y1, CSC111H1 or CSC148H1.'), strictCalculus,
    need('algebra', 'Linear algebra', 0.5, 'MAT223H1 MAT224H1 MAT240H1', 'One of MAT223H1, MAT224H1 or MAT240H1.'),
    need('multivariable', 'Multivariable calculus', 1, multivariable, 'MAT235Y1, MAT237Y1, MAT257Y1, or both MAT235H1 and MAT236H1.'),
    need('probability', 'Probability and statistics', 1, 'STA247H1 STA248H1 STA237H1 STA238H1 STA257H1 STA261H1 ECO227Y1', 'ECO227Y1, or one matching pair: STA237H1 and STA238H1, STA247H1 and STA248H1, or STA257H1 and STA261H1.'),
    need('regression', 'Data analysis', 0.5, 'STA302H1', 'STA302H1.'),
    need('methods', 'Methods', 0.5, 'STA314H1 STA365H1 STA347H1 STA357H1 STA355H1', 'One of STA314H1, STA365H1, STA347H1, STA357H1 or STA355H1.'),
    need('fourth', '400-level statistics', 0.5, 'STA414H1 STA437H1 STA442H1 STA457H1 STA465H1 STA475H1 STA480H1', 'One of STA414H1, STA437H1, STA442H1, STA457H1, STA465H1, STA475H1 or STA480H1.'),
    need('electives', 'Upper-level statistics', 1, 'STA303H1 STA304H1 STA305H1 STA313H1 STA314H1 STA347H1 STA355H1 STA365H1 STA410H1 STA414H1 STA437H1 STA442H1 STA447H1 STA450H1 STA452H1 STA453H1 STA457H1 STA465H1 STA475H1 STA480H1 STA490Y1 STA492H1 STA496H1 STA497H1', '1.0 more credit from the department list of 300- and 400-level STA courses.'),
    alone('Statistics'),
  ]),
  program('statistics-minor', 'Statistics minor', 'minor', BOTH, 'ASMIN2289', [
    calculus, need('programming', 'Programming', 0.5, 'CSC108H1 CSC110Y1 CSC111H1 CSC148H1', 'One of CSC108H1, CSC110Y1, CSC111H1 or CSC148H1.'),
    need('algebra', 'Linear algebra', 0.5, 'MAT223H1 MAT224H1 MAT240H1', 'One of MAT223H1, MAT224H1 or MAT240H1.'),
    need('probability', 'Probability and statistics', 1, 'STA220H1 STA221H1 ECO220Y1 STA255H1 STA237H1 STA238H1 STA247H1 STA248H1 STA257H1 STA261H1 ECO227Y1', 'ECO227Y1, or one accepted pair such as STA220H1 and STA255H1, or STA237H1 and STA238H1.'),
    need('regression', 'Data analysis', 0.5, 'STA302H1', 'STA302H1.'),
    need('electives', 'Upper-level statistics', 0.5, 'STA303H1 STA304H1 STA305H1 STA313H1 STA314H1 STA347H1 STA357H1 STA355H1 STA365H1 STA410H1 STA437H1 STA450H1 STA457H1', '0.5 credit from the department list of upper-level STA courses.'), alone('Statistics'),
  ]),
  program('math', 'Mathematics major', 'major', BOTH, 'ASMAJ1165', [
    strictCalculus, need('proofs', 'Abstract mathematics', 0.5, /^(MAT246H1|(MAT|APM)[234])/, 'MAT246H1. After MAT157Y1, or MAT158H1 and MAT159H1, 0.5 credit from any APM or MAT course at the 200 level or higher instead.'),
    need('multivariable', 'Multivariable calculus', 1, multivariable, 'MAT235Y1, MAT237Y1, MAT257Y1, or both MAT235H1 and MAT236H1.'),
    need('algebra', 'Linear algebra', 1, 'MAT223H1 MAT240H1 MAT224H1 MAT247H1', 'MAT223H1 or MAT240H1, then MAT224H1 or MAT247H1.'),
    need('equations', 'Differential equations', 0.5, 'MAT244H1 MAT267H1', 'MAT244H1 or MAT267H1.'),
    need('ethics', 'Ethics and social responsibility', 0.5, 'CSC300H1 EEB215H1 ENV200H1 ESS205H1 FOR201H1 HIS268H1 HPS200H1 HPS202H1 INS200H1 JPH441H1 PHL265H1 PHL271H1 PHL273H1 PHL275H1 PHL281H1 PHL295H1 SDS256H1', '0.5 credit from the department list, such as CSC300H1, ENV200H1 or PHL275H1.'),
    need('discrete', 'Algebra and combinatorics', 0.5, 'MAT301H1 MAT315H1 MAT332H1 MAT344H1', 'One of MAT301H1, MAT315H1, MAT332H1 or MAT344H1.'),
    need('analysis', 'Analysis', 0.5, 'MAT334H1 MAT337H1 MAT336H1', 'One of MAT334H1, MAT336H1 or MAT337H1.'),
    need('further', 'Further topics', 2, /^(ACT230|ACT240|STA247|STA257|APM236|(APM|MAT)[34]|HPS39[01]|PSL432)/, '2.0 credits from APM and MAT courses at the 300 level or higher, or the short list of related courses.'),
    need('fourth', '400-level mathematics', 0.5, /^(APM|MAT)4/, 'At least 0.5 credit of the further topics at the 400 level.', true), alone('Mathematics'),
  ]),
  program('math-minor', 'Mathematics minor', 'minor', BOTH, 'ASMIN1165', [
    strictCalculus, need('multivariable', 'Multivariable calculus', 1, multivariable, 'MAT235Y1, MAT237Y1, MAT257Y1, or both MAT235H1 and MAT236H1.'),
    need('algebra', 'Linear algebra', 0.5, 'MAT221H1 MAT223H1 MAT240H1', 'MAT223H1, MAT240H1, or MAT221H1 with at least 80%.'),
    need('further', 'Further fundamentals', 0.5, 'MAT224H1 MAT244H1 MAT246H1 APM236H1 MAT247H1', 'One of MAT224H1, MAT244H1, MAT246H1, MAT247H1 or APM236H1.'),
    need('advanced', 'Advanced topics', 1, /^((APM|MAT)[34]|HPS39[01]|PSL432)/, '1.0 credit from APM and MAT courses at the 300 level or higher.'), alone('Mathematics'),
  ]),
  program('psychology', 'Psychology major', 'major', BOTH, 'ASMAJ1160', [
    psychology, psychStats,
    need('social', 'Social and developmental core', 1, 'PSY210H1 PSY220H1 PSY230H1 PSY240H1', '1.0 credit from PSY210H1, PSY220H1, PSY230H1 and PSY240H1.'),
    need('brain', 'Brain and cognition core', 1, 'PSY260H1 PSY270H1 PSY280H1 PSY290H1', '1.0 credit from PSY260H1, PSY270H1, PSY280H1 and PSY290H1.'),
    need('fourth', '400-level psychology', 0.5, /^PSY4/, '0.5 credit in PSY at the 400 level.'),
    need('upper-a', 'Upper-level social and developmental', 0.5, CLUSTER_A, '0.5 credit at the 300 or 400 level from the department list for cluster A.'),
    need('upper-b', 'Upper-level brain and cognition', 0.5, CLUSTER_B, '0.5 credit at the 300 or 400 level from the department list for cluster B.'),
    need('upper', 'More upper-level psychology', 1, /^(PSY[34]|JLP)/, '1.0 more credit in PSY at the 300 or 400 level, from any cluster.'),
    need('any', 'Psychology or related courses', 1.5, new RegExp(`^(PSY|JLP|${RELATED.split(' ').join('|')})`), '1.5 credits at any level from psychology or the department list of related courses.'),
    alone('Psychology'),
  ]),
  program('psychology-minor', 'Psychology minor', 'minor', BOTH, 'ASMIN1160', [
    psychology, psychStats,
    need('core', 'Second-year psychology', 1, 'PSY210H1 PSY220H1 PSY230H1 PSY240H1 PSY260H1 PSY270H1 PSY280H1 PSY290H1', '1.0 credit from the eight second-year core courses, PSY210H1 to PSY290H1.'),
    need('upper', 'Upper-level psychology', 1, /^(PSY(?!304|306|399|405|406)[34]|JLP)/, '1.0 credit in PSY at the 300 or 400 level. Independent projects do not count.'),
    need('any', 'Psychology or related courses', 1, new RegExp(`^(PSY|JLP|${RELATED.split(' ').join('|')})`), '1.0 credit at any level from psychology or the department list of related courses.'),
    alone('Psychology'),
  ]),
  program('management', 'Management specialist', 'specialist', [ROTMAN], 'ASSPE2431', commerce([
    need('core', 'Management core', 3, RSM_CORE, 'RSM219H1, RSM222H1, RSM230H1, RSM250H1, RSM260H1 and RSM270H1.'),
    need('third', 'Third-year management core', 1.5, 'RSM332H1 RSM333H1 RSM392H1', 'RSM332H1, RSM333H1 and RSM392H1.'),
    need('economics', 'Upper-level economics', 1, /^ECO[34]/, '1.0 credit from ECO courses at the 300 level or higher.'),
    need('international', 'International business', 0.5, 'RSM437H1 RSM462H1 RSM480H1 RSM490H1 RSM491H1', '0.5 credit in international business: RSM437H1, RSM462H1, RSM480H1, RSM490H1, RSM491H1, or another the program office approves.'),
    need('electives', 'Upper-level management', 2, /^RSM[34]/, '2.0 more credits from RSM courses at the 300 level or higher.'),
    need('fourth', '400-level management', 1, /^RSM4/, 'Of those upper-level credits, at least 1.0 at the 400 level.', true),
  ])),
  program('finance', 'Finance and economics specialist', 'specialist', [ROTMAN], 'ASSPE2038', commerce([
    need('macro', 'Intermediate macroeconomics', 1, 'ECO208Y1 ECO209Y1', 'ECO208Y1 or ECO209Y1.'),
    need('core', 'Management core', 3, RSM_CORE, 'RSM219H1, RSM222H1, RSM230H1, RSM250H1, RSM260H1 and RSM270H1.'),
    need('third', 'Third-year finance core', 2, 'RSM336H1 RSM332H1 RSM333H1 RSM392H1', 'RSM332H1, RSM333H1, RSM336H1 and RSM392H1.'),
    need('economics', 'Upper-level economics', 2.5, /^ECO[34]/, '2.5 credits from ECO courses at the 300 level or higher.'),
    need('electives', '400-level finance', 2, 'RSM430H1 RSM432H1 RSM433H1 RSM434H1 RSM435H1 RSM436H1 RSM437H1 RSM438H1 RSM439H1', '2.0 credits from RSM430H1 to RSM439H1, or a finance special topics course the director approves.'),
  ])),
  program('accounting', 'Accounting specialist', 'specialist', [ROTMAN], 'ASSPE2676', commerce([
    need('core', 'Management core', 4, `${RSM_CORE} RSM220H1 RSM221H1`, 'RSM219H1, RSM220H1, RSM221H1, RSM222H1, RSM230H1, RSM250H1, RSM260H1 and RSM270H1.'),
    need('third', 'Third-year accounting core', 3.5, 'RSM321H1 RSM323H1 RSM324H1 RSM326H1 RSM332H1 RSM333H1 RSM392H1', 'RSM321H1, RSM323H1, RSM324H1, RSM326H1, RSM332H1, RSM333H1 and RSM392H1.'),
    need('economics', 'Upper-level economics', 0.5, /^ECO[34]/, '0.5 credit from ECO courses at the 300 level or higher.'),
    need('strategy', 'Fourth-year core', 0.5, 'RSM422H1', 'RSM422H1.'),
    need('electives', 'Accounting electives', 1.5, 'RSM225H1 RSM328H1 RSM420H1 RSM424H1 RSM425H1 RSM426H1 RSM429H1', '1.5 credits from RSM225H1, RSM328H1, RSM420H1, RSM424H1, RSM425H1, RSM426H1 and RSM429H1, or an accounting special topics course the director approves.'),
  ])),
]

const different = manual('different', 'Different credits in your programs', 'Two majors, or a major and two minors, need at least 12.0 different credits between them. Check this in Degree Explorer.')
const extra: Degree['combinations'] = [{ label: 'One specialist and one minor', kinds: { specialist: 1, minor: 1 } }, { label: 'One specialist and one major', kinds: { specialist: 1, major: 1 } }, { label: 'One specialist and two minors', kinds: { specialist: 1, minor: 2 } }]

/** An invented student with real courses. */
const attempts: Attempt[] = [
  { code: 'ECO101H1', grade: '82', status: 'done', term: 'Fall 2025' },
  { code: 'MAT133Y1', grade: '74', status: 'done', term: 'Fall 2025' },
  { code: 'PSY100H1', grade: '80', status: 'done', term: 'Fall 2025' },
  { code: 'AST101H1', grade: '72', status: 'done', term: 'Fall 2025' },
  { code: 'ECO102H1', grade: '77', status: 'done', term: 'Winter 2026' },
  { code: 'CSC108H1', grade: '85', status: 'done', term: 'Winter 2026' },
  { code: 'SOC100H1', grade: '76', status: 'done', term: 'Winter 2026' },
  { code: 'SOC150H1', grade: '71', status: 'done', term: 'Fall 2026' },
  { code: 'PSY220H1', grade: '73', status: 'done', term: 'Fall 2026' },
  { code: 'ECO200Y1', status: 'now', term: 'Fall 2026' },
  { code: 'ECO220Y1', status: 'now', term: 'Fall 2026' },
]

export const uoft: University = {
  id: 'uoft', name: 'University of Toronto', short: 'UofT', city: 'Toronto',
  registrar: { name: 'ACORN', url: 'https://acorn.utoronto.ca/' },
  links: {
    catalogue: { name: 'Academic Calendar', url: 'https://artsci.calendar.utoronto.ca/' },
    sections: { name: 'Timetable Builder', url: 'https://ttb.utoronto.ca/' },
    audit: { name: 'Degree Explorer', url: 'https://degreeexplorer.utoronto.ca/' },
  },
  timeZone: 'America/Toronto',
  creditStep: '0.5', load: { usual: 2.5, max: 3, summerMax: 1 }, secondYearAt: 4, letters: null, pass: '50',
  gradeHint: 'Use a percentage, such as 78.', groupLabel: 'Breadth',
  source: 'the 2026-27 Arts & Science Academic Calendar and Timetable Builder', dataAsOf: raw.date, seasonsFrom: 'this year',
  // Winter 2027 dates are the St. George dates another UofT faculty publishes. Later terms are placeholders for planning.
  terms: [
    { id: 'w27', name: 'Winter 2027', season: 'winter', start: '2027-01-11', end: '2027-04-09', published: true },
    { id: 's27', name: 'Summer 2027', season: 'summer', start: '2027-05-03', end: '2027-08-16', published: false },
    { id: 'f27', name: 'Fall 2027', season: 'fall', start: '2027-09-07', end: '2027-12-07', published: false },
    { id: 'w28', name: 'Winter 2028', season: 'winter', start: '2028-01-10', end: '2028-04-07', published: false },
    { id: 's28', name: 'Summer 2028', season: 'summer', start: '2028-05-01', end: '2028-08-14', published: false },
    { id: 'f28', name: 'Fall 2028', season: 'fall', start: '2028-09-05', end: '2028-12-05', published: false },
    { id: 'w29', name: 'Winter 2029', season: 'winter', start: '2029-01-08', end: '2029-04-06', published: false },
    { id: 's29', name: 'Summer 2029', season: 'summer', start: '2029-05-07', end: '2029-08-20', published: false },
    { id: 'f29', name: 'Fall 2029', season: 'fall', start: '2029-09-04', end: '2029-12-04', published: false },
    { id: 'w30', name: 'Winter 2030', season: 'winter', start: '2030-01-07', end: '2030-04-05', published: false },
    { id: 's30', name: 'Summer 2030', season: 'summer', start: '2030-05-06', end: '2030-08-19', published: false },
    { id: 'f30', name: 'Fall 2030', season: 'fall', start: '2030-09-03', end: '2030-12-03', published: false },
    { id: 'w31', name: 'Winter 2031', season: 'winter', start: '2031-01-06', end: '2031-04-04', published: false },
  ],
  courses, sections: sections(raw, 'w27'), yearLong: sections(raw, 'w27', raw.yearLong), instructors: raw.instructors!.map((i) => ({ ...i, dept: others.find((d) => i.dept === `@${d.id.slice(5)}`)?.school ?? i.dept })),
  // The timetable gives building codes only, and no walking times, so walks between buildings stay unknown.
  places: raw.places!.map(({ id }) => ({ id, name: `Building ${id.split('-')[0].toUpperCase()}${id.endsWith('-mississauga') ? ', Mississauga' : id.endsWith('-scarborough') ? ', Scarborough' : ''}`, area: id })),
  walkWithin: 0, walk: {}, endsEarly: 10,
  degrees: [
    {
      id: ARTSCI, name: 'Honours BA or BSc', school: 'Arts & Science', requirements: [...general(), different], limits,
      combinations: [
        { label: 'One specialist', kinds: { specialist: 1 } }, { label: 'Two majors', kinds: { major: 2 } },
        { label: 'One major and two minors', kinds: { major: 1, minor: 2 } }, { label: 'Two majors and one minor', kinds: { major: 2, minor: 1 } }, ...extra,
      ],
    },
    {
      id: ROTMAN, name: 'Bachelor of Commerce', school: 'Rotman Commerce', limits,
      requirements: general([{ id: 'fourth', label: '400-level credits', kind: 'credits', need: 1, match: { minLevel: 400 }, shared: true, text: 'At least 1.0 credit at the 400 level.' }]),
      combinations: [{ label: 'One specialist', kinds: { specialist: 1 } }, ...extra],
    },
    ...others,
  ],
  programs: [...programs, ...more(imported as RawPrograms, 'uoft', { both: BOTH, arts: [ARTSCI], commerce: [ROTMAN] }, programs), ...suppliedPrograms('uoft', list as Supplied)],
  sample: {
    degree: ARTSCI,
    // A major needs a second minor, so there is a program choice left to make.
    programs: ['uoft-economics', 'uoft-psychology-minor'],
    attempts,
    paste: attempts.map((a) => `${a.code}, ${a.grade ?? 'in progress'}, ${a.term}`).join('\n'),
    saved: ['ECO364H1', 'PSY240H1', 'PSY260H1'],
  },
}
