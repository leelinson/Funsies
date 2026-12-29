import { expect, test } from 'vitest'
import { alongside, excerpt, nyuBody, nyuRule, restriction, slug, stated, text, uoftRule } from '../scripts/import-parse.mjs'

test('UofT prerequisites: slashes are choices, commas and semicolons are all needed, grades stay with their course', () => {
  expect(uoftRule('ECO101H1(63%), ECO102H1(63%); MAT133Y1/ (MAT135H1, MAT136H1)')).toEqual({ all: [
    { course: 'ECO101H1', min: '63' }, { course: 'ECO102H1', min: '63' },
    { any: [{ course: 'MAT133Y1' }, { all: [{ course: 'MAT135H1' }, { course: 'MAT136H1' }] }] },
  ] })
  expect(uoftRule('60% or higher in CSC148H1/ 60% or higher in CSC111H1')).toEqual({ any: [{ course: 'CSC148H1', min: '60' }, { course: 'CSC111H1', min: '60' }] })
  expect(uoftRule('PSY100H1/ (PSYA01H3 and PSYA02H3), and STA220H1 or ECO220Y1')).toEqual({ all: [
    { any: [{ course: 'PSY100H1' }, { all: [{ course: 'PSYA01H3' }, { course: 'PSYA02H3' }] }] }, { any: [{ course: 'STA220H1' }, { course: 'ECO220Y1' }] },
  ] })
  // A misplaced bracket in the calendar would otherwise ask for two calculus sequences at once.
  expect(uoftRule('(MAT148H1, MAT149H1/ MAT137Y1)')).toEqual({ any: [{ all: [{ course: 'MAT148H1' }, { course: 'MAT149H1' }] }, { course: 'MAT137Y1' }] })
  expect(uoftRule('')).toBeUndefined()
})

test('wording that is not fully understood is kept as written', () => {
  expect(uoftRule('CSC148H1; permission of the instructor')).toEqual({ all: [{ course: 'CSC148H1' }, { manual: 'permission of the instructor' }] })
  expect(uoftRule('CSC148H1, or a similar course')).toEqual({ manual: 'CSC148H1, or a similar course' })
  expect(uoftRule('Knowledge of Latin/Greek')).toEqual({ manual: 'Knowledge of Latin/Greek' })
})

test('UofT corequisites, shared minimum grades and choices in words', () => {
  expect(uoftRule('PSY100H1', 'STA220H1')).toEqual({ all: [{ course: 'PSY100H1' }, { course: 'STA220H1', together: true }] })
  expect(uoftRule('', 'STA220H1 and approval')).toEqual({ manual: 'Taken before or at the same time: STA220H1 and approval' })
  expect(uoftRule('60% or higher in (CSC148H1/ CSC111H1)')).toEqual({ any: [{ course: 'CSC148H1', min: '60' }, { course: 'CSC111H1', min: '60' }] })
  expect(uoftRule('CSC108H1/ (equivalent programming experience)')).toEqual({ any: [{ course: 'CSC108H1' }, { manual: 'equivalent programming experience' }] })
})

test('NYU prerequisites: exams stay as words, and mixed joins without brackets are not guessed', () => {
  expect(nyuRule('Min grade C for all reqs: (ECON-UA 2 OR AP Exam Microeconomics >= 4) AND MATH-UA 121')).toEqual({ all: [
    { any: [{ course: 'ECON-UA 2', min: 'C' }, { manual: 'AP Exam Microeconomics >= 4' }] }, { course: 'MATH-UA 121', min: 'C' },
  ] })
  expect(nyuRule('ECON-UA 1 AND ECON-UA 2 OR ECON-UB 1')).toEqual({ manual: 'ECON-UA 1 AND ECON-UA 2 OR ECON-UB 1' })
  expect(nyuRule('MATH-UA 262 with a Minimum Grade of C or MATH-UA 268')).toEqual({ any: [{ course: 'MATH-UA 262', min: 'C' }, { course: 'MATH-UA 268' }] })
  expect(nyuRule('')).toBeUndefined()
})

test('text, ids and openings', () => {
  expect(text('<p>Labour &amp; pay\u2014today</p>')).toBe('Labour & pay, today')
  expect(slug('José Núñez-Ruiz')).toBe('jose-nunez-ruiz')
  expect(excerpt(`${'A sentence that is long enough to keep on its own here. '.repeat(3)}${'word '.repeat(60)}`)).toEqual([expect.stringMatching(/here\.$/), true])
  expect(excerpt('Short.')).toEqual(['Short.', false])
})

test('NYU descriptions lose the old teachers and terms in front, never a prerequisite', () => {
  expect(nyuBody('Gollwitzer, West. Offered every semester. 4 points. Introduction to theories.')).toBe('Introduction to theories.')
  expect(nyuBody('Prerequisite: by application. Offered every year. 4 points. Trains students.')).toMatch(/^Prerequisite/)
  expect(nyuBody('Reed. Offered every year. 4 points.')).toBe('Reed. Offered every year. 4 points.')
})

test('NYU corequisites, and prerequisites that only the description states', () => {
  expect(nyuRule('Minimum grade C for all requisites: ECON-UA 10 AND ECON-UA 12.')).toEqual({ all: [{ course: 'ECON-UA 10', min: 'C' }, { course: 'ECON-UA 12', min: 'C' }] })
  expect(nyuRule('CM-UY 2211 AND Corequisite: CM-UY 2223')).toEqual({ all: [{ course: 'CM-UY 2211' }, { course: 'CM-UY 2223', together: true }] })
  // A corequisite inside brackets belongs to one of several choices, so it is not pulled out.
  expect(nyuRule('(BIOL-UA 12 AND Corequisite: BIOL-UA 21) OR CHEM-UA 881')).toHaveProperty('any')
  expect(alongside('EX-UY 1.')).toEqual({ course: 'EX-UY 1', together: true })
  expect(stated('Taught in English. Prerequisite: JOUR-UA 101 or permission of the instructor.')).toEqual({ any: [{ course: 'JOUR-UA 101' }, { manual: 'permission of the instructor' }] })
  expect(stated('Prerequisite: None. Fulfillment: Humanities.')).toBe('none')
  expect(stated('There is no prerequisite for this course.')).toBe('none')
  expect(stated('Topics and prerequisites vary by semester.')).toEqual({ manual: 'Topics and prerequisites vary by semester' })
  expect(stated('Prerequisites: SOCS-SHU 150 OR 160.')).toEqual({ manual: 'Prerequisites: SOCS-SHU 150 OR 160' })
  expect(stated('It is a prerequisite for advanced courses.')).toBeUndefined()
  expect(stated('A survey of film.')).toBeUndefined()
})

test('a limit on who may register is not a prerequisite', () => {
  expect(restriction('Studies of finance. Restriction: not open to students from the Stern School of Business. Offered every year.')).toBe('Not open to students from the Stern School of Business')
  expect(restriction('A course open to everyone.')).toBeUndefined()
})

test('UofT wording: credits that include courses, and advice after the rule', () => {
  expect(uoftRule('10.0 credits including BMS100H1, BMS200Y1. Students who do not meet these prerequisites are encouraged to contact the unit')).toEqual({ all: [{ manual: '10.0 credits' }, { course: 'BMS100H1' }, { course: 'BMS200Y1' }] })
  expect(uoftRule('9.0 credits including VPAB16H3 and VPAB17H3 (or its equivalent with permission)')).toEqual({ manual: '9.0 credits including VPAB16H3 and VPAB17H3 (or its equivalent with permission)' })
})

const c = (course: string, min?: string) => ({ course, ...(min && { min }) })
const manual = (words: string) => ({ manual: words })
const asWritten = (read: (words: string) => unknown, ...wordings: string[]) => { for (const words of wordings) expect(read(words)).toEqual(manual(words)) }

test('UofT rules in words, as Mississauga and Scarborough write them', () => {
  expect(uoftRule('(RLG205H5 or RLG210H5 or RLG303H5) and 1.5 RLG credits')).toEqual({ all: [{ any: [c('RLG205H5'), c('RLG210H5'), c('RLG303H5')] }, manual('1.5 RLG credits')] })
  expect(uoftRule('PHL103H5 or PHL113H5 or 4.0 credits')).toEqual({ any: [c('PHL103H5'), c('PHL113H5'), manual('4.0 credits')] })
  expect(uoftRule('NML210Y1 or LIN100Y1, or permission of the instructor')).toEqual({ any: [c('NML210Y1'), c('LIN100Y1'), manual('permission of the instructor')] })
  expect(uoftRule('PSY201H5 (or equivalent) and PSY270H5 and PSY290H5')).toEqual({ all: [{ any: [c('PSY201H5'), manual('equivalent')] }, c('PSY270H5'), c('PSY290H5')] })
  asWritten(uoftRule, 'MAT234H1, MIE210H1, MIE230H1, MIE312H1 or equivalent', 'EAS300Y1/ EAS301H1 (minimum 70%)/ equivalent as determined by placement process',
    'JAV200H1/VIS200H1, VIS326 or 1.0 credit at the 300 or higher level in VIS courses and permission of instructor')
})

test('UofT "1.0 credit from" counts courses only when they weigh the same', () => {
  expect(uoftRule('ECO220Y5 or 1.0 credit from (STA256H5 or STA258H5 or STA260H5)')).toEqual({ any: [c('ECO220Y5'), { n: 2, of: [c('STA256H5'), c('STA258H5'), c('STA260H5')] }] })
  expect(uoftRule('9.0 credits, including one of: ARH100Y1, ARH205H1, NMC260H1, NMC262H1')).toEqual({ all: [manual('9.0 credits'), { any: [c('ARH100Y1'), c('ARH205H1'), c('NMC260H1'), c('NMC262H1')] }] })
  asWritten(uoftRule, '1.0 credit from ARH100Y1, ARH205H1, NMC260H1', '1.5 credits from ARH205H1, NMC260H1')
})

test('UofT sentences after a rule: advice goes, another way in is a choice, a condition stays', () => {
  expect(uoftRule('CJS200H1 or CJS201H1, and permission from the CJS Undergraduate Director. For instructions on how to enrol in this course, please visit the ATCJS webpage'))
    .toEqual(manual('CJS200H1 or CJS201H1, and permission from the CJS Undergraduate Director'))
  expect(uoftRule('ANT202H5 or (BIO206H5, BIO207H5). Enrolment without the above requirements may be granted by permission of instructor'))
    .toEqual({ any: [c('ANT202H5'), { all: [c('BIO206H5'), c('BIO207H5')] }, manual('Enrolment without the above requirements may be granted by permission of instructor')] })
  expect(uoftRule('EAS209H1. Students who did not take the prerequisite in the preceding academic year must take the placement test.'))
    .toEqual({ all: [c('EAS209H1'), manual('Students who did not take the prerequisite in the preceding academic year must take the placement test')] })
  asWritten(uoftRule, 'CSC148H1. Some other sentence about CSC165H1')
})

test('NYU lists, titles and grades in words', () => {
  expect(nyuRule('(CE-UY 2343 or CE-UY 3303 (or equivalent)), CE-UY 2533, CE-UY 3153, and Senior standing.'))
    .toEqual({ all: [{ any: [c('CE-UY 2343'), c('CE-UY 3303'), manual('equivalent')] }, c('CE-UY 2533'), c('CE-UY 3153'), manual('Senior standing')] })
  expect(nyuRule('Music Technology Fundamentals (MUSIC-UH 1002) or an equivalent course at NYU.')).toEqual({ any: [c('MUSIC-UH 1002'), manual('an equivalent course at NYU')] })
  expect(nyuRule('Minimum grades of C in (MATH-UA 123 or MATH-UA 129) and (MATH-UA 140 or MATH-UA 148).'))
    .toEqual({ all: [{ any: [c('MATH-UA 123', 'C'), c('MATH-UA 129', 'C')] }, { any: [c('MATH-UA 140', 'C'), c('MATH-UA 148', 'C')] }] })
  expect(nyuRule('MKTG-UB 1 (or MKTG-UB 9001) AND STAT-UB 3 (or ECON-UA 19).')).toEqual({ all: [{ any: [c('MKTG-UB 1'), c('MKTG-UB 9001')] }, { any: [c('STAT-UB 3'), c('ECON-UA 19')] }] })
  expect(nyuRule('EAST-UA 204 OR EAST-UA 9204 OR CHIN-SHU 202).')).toEqual({ any: [c('EAST-UA 204'), c('EAST-UA 9204'), c('CHIN-SHU 202')] })
  expect(nyuRule('FMTV-UT 1017 AND Restriction: (Academic Plan = Film and Television-BFA OR Student Group = Dual Deg: BS/BFA @ Stern/Tisch).'))
    .toEqual({ all: [c('FMTV-UT 1017'), manual('Restriction: (Academic Plan = Film and Television-BFA OR Student Group = Dual Deg: BS/BFA @ Stern/Tisch)')] })
  // SCIEN-UH 1341's own page.
  expect(alongside('SCIEN-UH 1341, SCIEN-UH 1342, SCIEN-UH 1343, SCIEN-UH 1344C and SCIEN-UH 1344B.')).toEqual(manual('Taken before or at the same time: SCIEN-UH 1341, SCIEN-UH 1342, SCIEN-UH 1343, SCIEN-UH 1344C and SCIEN-UH 1344B.'))
  asWritten(nyuRule, 'C or better in MA-UY 1124 or MA-UY 1424.', 'EAST-UA 204 AND EAST-UA 9204 OR CHIN-SHU 202).', 'ECON-UA 1, ECON-UA 2', 'PSYCH-UA 1 OR CAMS-UA 101 with a Minimum Grade of C.')
})
