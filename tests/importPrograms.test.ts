import { expect, test } from 'vitest'
import { nyuProgram, uoftProgram } from '../scripts/import-programs.mjs'

const uoftKnown = new Map(['ECO101H1', 'ECO102H1', 'ECO200Y1', 'ECO204Y1', 'ECO313H1', 'ECO325H1', 'ECO401H1', 'ECO402H1', 'STA220H1', 'PHL265H1', 'PHL365H1'].map((c) => [c, c[6] === 'Y' ? 1 : 0.5]))
const uoft = (...lines: string[]) => uoftProgram(lines.map((l) => `<p>${l}</p>`).join(''), uoftKnown, [['Philosophy', ['PHL']]])
type Req = { label: string; text: string; need?: number; codes?: string; shared?: true }
const checks = (p: { requirements: Req[] }) => p.requirements.filter((r) => r.need && !r.shared).map((r) => [r.need, r.codes])

test('UofT: required courses, choices, levels and the rest up to the total', () => {
  const p = uoft('(4.0 credits, including at least 1.0 credit at the 300+ level)', 'First Year:', '1. ECO101H1, ECO102H1', 'Higher Years:', '2. ECO200Y1/ ECO204Y1', '3. 1.0 credit from: ECO313H1, ECO325H1, ECO401H1', '4. Additional ECO courses at the 400-level to a total of 4.0 credits')
  expect(checks(p)).toEqual([[1, 'ECO101H1,ECO102H1'], [1, 'ECO200Y1,ECO204Y1'], [1, 'ECO313H1,ECO325H1,ECO401H1'], [1, 'ECO401H1,ECO402H1']])
  expect(p.partial).toBe(false)
  expect(p.requirements.find((r: Req) => r.shared)).toMatchObject({ need: 1, label: 'Upper-level credits' })
})

test('UofT: a list further down is used by the line that names it, and is not owed on top', () => {
  const p = uoft('(1.5 credits)', '1. ECO101H1', '2. 1.0 credit from Group A', 'Group A: Theory', 'ECO313H1, ECO325H1, ECO401H1')
  expect(checks(p)).toEqual([[0.5, 'ECO101H1'], [1, 'ECO313H1,ECO325H1,ECO401H1']])
  expect(checks(uoft('(1.0 credit)', '1.0 credit in philosophy courses'))).toEqual([[1, 'PHL265H1,PHL365H1']])
})

test('UofT: what does not add up is said, never guessed', () => {
  const under = uoft('(2.0 credits)', '1. ECO101H1', '2. A research project approved by the department')
  expect(under.partial).toBe(true)
  expect(under.requirements.at(-1)!.text).toContain('0.5 of the 2.0 credits')
  const over = uoft('(0.5 credits)', '1. 1.0 credit from ECO101H1, ECO102H1, ECO313H1')
  expect(checks(over)).toEqual([])
  expect(over.requirements.at(-1)!.label).toBe('Check the whole program')
})

const nyuKnown = new Map([...[1, 2, 101, 102, 201, 202, 310, 421, 473].map((n): [string, number] => [`CSCI-UA ${n}`, 4]), ['SOC-UA 1', 4], ['SOC-UA 135', 4], ['SOC-UA 414', 4]])
const row = (cls: string, first: string, hours = '') => `<tr class="${cls}"><td>${first}</td><td></td><td class="hourscol">${hours}</td></tr>`
const note = (words: string, hours = '', inner = false) => row('even', `${inner ? '<div class="blockindent">' : ''}<span class="courselistcomment">${words}</span>`, hours)
const nyu = (rows: string) => nyuProgram(`<div id="curriculumtextcontainer"><h2>Program Requirements</h2><table class="sc_courselist">${rows}</table><!--end #`, nyuKnown, [['Sociology', 'SOC-UA']])[0]

test('NYU: a table with a course, a choice and an open elective', () => {
  const p = nyu(row('even areaheader', 'General Education Requirements') + note('First-Year Seminar', '4') + row('even areaheader', 'Minor Requirements') + row('even', 'CSCI-UA 101', '4') + note('Select one of the following:', '4')
    + note('CSCI-UA 400-level elective', '', true) + row('even', '<div class="blockindent">CSCI-UA 202') + row('odd listsum', 'Total Credits', '12'))
  expect(checks(p)).toEqual([[4, 'CSCI-UA 101'], [4, 'CSCI-UA 421,CSCI-UA 473,CSCI-UA 202']])
  expect(p.partial).toBe(false)
})

test('NYU: rows that repeat an open elective are one requirement, and wording that names no course stays wording', () => {
  const p = nyu(row('even', 'SOC-UA 1', '4') + note('Select two Sociology courses') + note('SOC-UA ----', '4') + note('SOC-UA ----', '4') + note('One designated elective', '4') + row('odd listsum', 'Total Credits', '16'))
  expect(checks(p)).toEqual([[4, 'SOC-UA 1'], [8, 'SOC-UA 1,SOC-UA 135,SOC-UA 414']])
  expect(p.partial).toBe(true)
  expect(p.requirements.at(-1)!.text).toBe('One designated elective (4 credits).')
})

test('NYU: a row that asks for more than its own column says is not a full check', () => {
  const p = nyu(note('Complete 12 credits in any combination:', '8') + row('even', '<div class="blockindent">CSCI-UA 101') + row('even', '<div class="blockindent">CSCI-UA 102') + row('odd listsum', 'Total Credits', '8'))
  expect(p.partial).toBe(true)
})
