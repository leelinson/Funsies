import { expect, test } from 'vitest'
import { corequisite, prerequisite, restriction } from '../scripts/purdue-parse.mjs'

/** The page names its own course after the table, outside of the rule. */
const page = (body: string) => `<section aria-labelledby="preReqs"><h3>Catalog Prerequisites</h3>${body}
  <span class="notvisible" id="subjectCode">CS</span><span class="notvisible" id="courseNumber">99900</span></section>`
/** Each row as the page prints it: And/Or | ( | Test | Score | Subject | Course Number | Level | Grade | ) */
const table = (...rows: string[]) => page(`<table class="basePreqTable"><thead><tr>${'<th></th>'.repeat(9)}</tr></thead><tbody>
  ${rows.map((r) => `<tr>${r.split('|').map((c) => `<td>${c}</td>`).join('\n')}</tr>`).join('\n')}</tbody></table>`)
const area = (...cells: string[]) => page(`<table class="cappPreqTable cappPreq-align"><thead><tr><th>Area Prerequisites</th></tr></thead><tbody>
  ${cells.map((c) => `<tr>\n<td>${c}</td>\n</tr>`).join('\n')}</tbody></table>`)
const NOT = '\n May not be taken concurrently. '
const C = (code: string, min = 'C') => ({ course: code, min })

test('a page without prerequisites says so', () => {
  expect(prerequisite(page('No prerequisite information available.'))).toBe('none')
})

test('the table: CS 25000, CS 25100 and CS 25200', () => {
  expect(prerequisite(table('||||CS-Computer Sciences|18200|Undergraduate|C|', 'And||||CS-Computer Sciences|24000|Undergraduate|C|'))).toEqual({ all: [C('CS 18200'), C('CS 24000')] })
  expect(prerequisite(table('||||CS-Computer Sciences|18200|Undergraduate|C|', 'And|(|||CS-Computer Sciences|24000|Undergraduate|C|', 'Or||||CS-Computer Sciences|24200|Undergraduate|C|', 'Or||||STAT-Statistics|24200|Undergraduate|C|)')))
    .toEqual({ all: [C('CS 18200'), { any: [C('CS 24000'), C('CS 24200'), C('STAT 24200')] }] })
  expect(prerequisite(table('||||CS-Computer Sciences|25000|Undergraduate|C|', 'And||||CS-Computer Sciences|25100|Undergraduate|C|'))).toEqual({ all: [C('CS 25000'), C('CS 25100')] })
})

test('the table: nested brackets on rows of their own, as in MA 16600', () => {
  const ma = (n: string) => `MA-Mathematics|${n}|Undergraduate|C-`
  const c = (n: string) => C(n, 'C-')
  expect(prerequisite(table(
    `||||${ma('16100')}|`, `Or||||${ma('16300')}|`, `Or||||${ma('16500')}|`, 'Or||||MATH-Mathematics|16500|Undergraduate|C-|', `Or||||${ma('16700')}|`,
    `Or|(|||${ma('22100')}|`, `And|(|||${ma('22200')}|`, `Or||||${ma('16021')}|)`, '||||||||)', `Or|(|||${ma('22300')}|`, `And||||${ma('22400')}|)`,
    'Or|(|||||||', `|(|||${ma('23100')}|`, `Or||||${ma('16010')}|)`, `And|(|||${ma('23200')}|`, `Or||||${ma('16020')}|)`, '||||||||)',
  ))).toEqual({ any: [
    c('MA 16100'), c('MA 16300'), c('MA 16500'), c('MATH 16500'), c('MA 16700'),
    { all: [c('MA 22100'), { any: [c('MA 22200'), c('MA 16021')] }] }, { all: [c('MA 22300'), c('MA 22400')] },
    { all: [{ any: [c('MA 23100'), c('MA 16010')] }, { any: [c('MA 23200'), c('MA 16020')] }] },
  ] })
})

test('the table: tests, grades, and duplicates', () => {
  expect(prerequisite(table('||ALEKS Math Assessment|085|||||', 'Or||||MA-Mathematics|15900|Undergraduate|D-|', 'Or||||MA-Mathematics|15900|Undergraduate|D-|', 'Or||||MA-Mathematics|15400|Undergraduate|D+|')))
    .toEqual({ any: [{ manual: 'ALEKS Math Assessment, at least 85' }, { course: 'MA 15900' }, C('MA 15400', 'D+')] })
  expect(prerequisite(table('||||AAE-Aero &amp; Astro Engineering|29199|Undergraduate|S|'))).toEqual({ manual: 'AAE 29199 with a grade of S' })
})

test('And beside Or in one bracket has no agreed order, so only that bracket stays as words', () => {
  expect(prerequisite(table('||||ASM-Agricultural Systems Mgmt|10500|Undergraduate|D-|', 'Or|(|||ASM-Agricultural Systems Mgmt|10400|Undergraduate|D-|', 'And||||AGEC-Agricultural Economics|20200|Undergraduate|D-|)', 'And||||PHYS-Physics|21400|Undergraduate|D-|')))
    .toEqual({ manual: 'ASM 10500 or (ASM 10400 and AGEC 20200) and PHYS 21400' })
  expect(prerequisite(table('||||CIT-Computer &amp; Info Tech|30400|Undergraduate|D-|', 'And|(|||CIT-Computer &amp; Info Tech|31300|Undergraduate|D-|', 'And||||CIT-Computer &amp; Info Tech|34700|Undergraduate|D-|', 'Or||||CIT-Computer &amp; Info Tech|38800|Undergraduate|D-|)')))
    .toEqual({ all: [{ course: 'CIT 30400' }, { manual: 'CIT 31300 and CIT 34700 or CIT 38800' }] })
  // A bracket that never closes.
  expect(prerequisite(table('|(|||CS-Computer Sciences|18000|Undergraduate|C|', 'Or||||CS-Computer Sciences|17600|Undergraduate|C|'))).toEqual({ manual: '(CS 18000 (C or better) or CS 17600 (C or better)' })
})

test('area pages: "or" joins the brackets of one set and "and" starts the next, as in CS 18200', () => {
  const c = (subject: string, n: string) => `\nCourse or Test: ${subject} ${n} \nMinimum Grade of C${NOT}`
  expect(prerequisite(area('Prerequisites:CS 18200 Requisites\n', 'General Requirements:  ',
    `(${c('CS-Computer Sciences', '17600')}`, `)\n or \n(${c('CS-Computer Sciences', '18000')}`, `)\n and \n(${c('MA-Mathematics', '16100')}`,
    `)\n or \n(${c('MA-Mathematics', '22100')}`, ` and ${c('MA-Mathematics', '22200')}`, `)\n or \n(${c('MATH-Mathematics', '16500')}`, ')')))
    .toEqual({ all: [{ any: [C('CS 17600'), C('CS 18000')] }, { any: [C('MA 16100'), { all: [C('MA 22100'), C('MA 22200')] }, C('MATH 16500')] }] })
})

test('area pages: sets, averages, credits, placement tests and courses in the same term', () => {
  const gpa = ['Prerequisites:Minimum GPA of 2.5 \n', 'General Requirements: 2.5 gpa', ` 00100 to 59000\n${NOT}`]
  expect(prerequisite(area(...gpa, 'Prerequisites:PHSC 42200 Requisites', 'General Requirements: 2.5 gpa', '(\nCourse or Test: BIOL-Biological Sciences 22100 \nMinimum Grade of D-\n May be taken concurrently. ', ')')))
    .toEqual({ all: [{ manual: 'Minimum GPA of 2.5' }, { course: 'BIOL 22100', together: true }] })
  expect(prerequisite(area('Prerequisites:3 Credits in Biology', 'General Requirements:  ', `Course or Test: BIOL-Biological Sciences null\nRequired Credits: 3.0\nMinimum Grade of D-${NOT}`))).toEqual({ manual: 'At least 3 credits in BIOL' })
  // The page leaves out what stands before a test: certain at the start, a guess anywhere else.
  expect(prerequisite(area('Prerequisites:FR 21200 Prerequisites', 'General Requirements:  ', `FL Placement - French 18 to 21${NOT}`, `)\n or \n(\nCourse or Test: FR-French 10200 \nMinimum Grade of D-${NOT}`, ')')))
    .toEqual({ any: [{ manual: 'FL Placement - French, score 18 to 21' }, { course: 'FR 10200' }] })
  expect(prerequisite(area('Prerequisites:KOR 10200 Prerequisites', 'General Requirements:  ', `(\nCourse or Test: KOR-Korean 10100 \nMinimum Grade of D-${NOT}`, `FL Placement - Korean 006 to 007${NOT}`, ')')))
    .toEqual({ manual: 'KOR 10100; FL Placement - Korean, score 6 to 7' })
})

test('area pages: numbered rules have no agreed order, so they stay as words', () => {
  const c = (n: string) => `CS-Computer Sciences ${n} \nMinimum Grade of C- ${NOT}`
  expect(prerequisite(area('Prerequisites:PHIL 32300 Requisites', 'General Requirements:  ', `(Rule: 1: CS176or177 for a total of 1 conditions )${c('17600')}${c('17700')}End of Rule 1`, `andRule: 2: PHIL for a total of 1 conditions PHIL-Philosophy 20700 ${NOT}End of Rule 2`)))
    .toEqual({ manual: '(1 of: CS 17600 (C- or better), CS 17700 (C- or better)) and (PHIL 20700)' })
})

test('corequisites can be taken in the same term, and all of them count', () => {
  const co = (rows: string) => `<section aria-labelledby="coReqs"><h3>Corequisites</h3>${rows}</section>`
  expect(corequisite(co('No corequisite course information available.'))).toBeUndefined()
  expect(corequisite(co(`<table class="basePreqTable"><thead><tr><th>Subject</th><th>Course Number</th><th>Title</th></tr></thead><tbody>
    <tr><td>EDCI-Educ-Curric &amp; Instruction</td><td>36101</td><td>Teaching Social Studies K-2</td></tr>
    <tr><td>EDCI-Educ-Curric &amp; Instruction</td><td>36401</td><td>Teaching Math K-2</td></tr></tbody></table>`)))
    .toEqual({ all: [{ course: 'EDCI 36101', together: true }, { course: 'EDCI 36401', together: true }] })
})

test('restrictions become plain sentences, without the ones every student here meets', () => {
  const limit = (head: string, ...names: string[]) => `<span class="status-bold">${head}</span> <br/>${names.map((n) => `<span class="detail-popup-indentation">${n}</span><br/>`).join('\n')}<br/>`
  expect(restriction('<section>No course restriction information is available.</section>')).toBeUndefined()
  expect(restriction(limit('Must be enrolled in one of the following Levels:', 'Undergraduate (UG)') + limit('Cannot be enrolled in one of the following Levels:', 'Graduate (GR)'))).toBeUndefined()
  expect(restriction(limit('Must be enrolled in one of the following Majors:', 'Aero &amp; Astro Engineering (AAE)') + limit('Cannot be enrolled in one of the following Classes:', 'Freshman: 0 - 14 hours (01)', 'Freshman: 15 - 29 hours (02)', 'Sophomore: 30 - 44 hours (03)')))
    .toBe('Must be in this major: Aero & Astro Engineering. Not open to: Freshman, Sophomore (30 - 44 hours).')
  // Banner cuts one name into pieces at its commas, and gives one name two codes.
  expect(restriction(limit('Must be enrolled in one of the following Fields of Study (Major, Minor or Concentration):', 'Data Science (DSCS)', 'Data Science (DSST)', 'IM/Sci', 'Tech', 'Engr &amp; Math (IMST)')))
    .toBe('Must be in one of these majors, minors or concentrations: Data Science; IM/Sci, Tech, Engr & Math.')
  const long = restriction(limit('Must be enrolled in one of the following Majors:', ...Array.from({ length: 30 }, (_, k) => `Industrial Management ${k} (I${k})`)))!
  expect(long).toMatch(/ and \d+ more\.$/)
  expect(long.length).toBeLessThanOrEqual(300)
})
