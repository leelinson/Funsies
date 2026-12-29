// Reads the requirement pages of Purdue's Banner system. Anything not understood completely stays as readable words.
import { text } from './import-parse.mjs'

const cells = (html, tag) => [...html.matchAll(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) => m[1])
const unique = (list) => [...new Map(list.map((x) => [JSON.stringify(x), x])).values()]
const join = (key, parts) => { const all = unique(parts.flatMap((p) => p[key] ?? [p])); return all.length > 1 ? { [key]: all } : all[0] }

const leaf = (course, grade, together) => {
  // D- is the lowest passing grade, so it asks for nothing more than a pass.
  if (!grade || grade === 'D-' || /^[A-D][+-]?$/.test(grade)) return { course, ...(grade && grade !== 'D-' && { min: grade }), ...(together && { together }) }
  return { manual: `${course} with a grade of ${grade}${together ? ' (may be taken at the same time)' : ''}` }
}
const said = (r) => r.manual ?? (r.course ? `${r.course}${r.min ? ` (${r.min} or better)` : ''}${r.together ? ' (may be taken at the same time)' : ''}` : (r.all ?? r.any).map(inside).join(r.all ? ' and ' : ' or '))
const inside = (r) => (r.all || r.any ? `(${said(r)})` : said(r))
/** The words of a list whose joining words can't be relied on. */
const spelled = (tokens) => tokens
  .filter((t, k) => !(t === '(' && tokens[k + 2] === ')') && !(t === ')' && tokens[k - 2] === '('))
  .map((t, k, all) => (typeof t === 'string' ? t : `${typeof all[k - 1] === 'object' ? '; ' : ''}${said(t)}`)).join(' ').replace(/\( /g, '(').replace(/ (?=[);])/g, '').replace(/^\(([^()]*)\)$/, '$1')

/** Tokens are brackets, 'and', 'or' and rules. In `area` pages "(A) or (B) and (C)" means (A or B) and C. */
function tree(tokens, area) {
  const stack = [{ parts: [], signs: [] }]
  const close = ({ parts, signs }) => {
    if (!parts.length || parts.length !== signs.length + 1) throw new Error('unread')
    if (new Set(signs).size < 2) return join(signs[0] === 'or' ? 'any' : 'all', parts.map((p) => p.rule))
    if (!area || stack.length || !parts.every((p) => p.bracket)) return { manual: parts.map((p, k) => `${k ? `${signs[k - 1]} ` : ''}${inside(p.rule)}`).join(' ') }
    const sets = [[]]
    parts.forEach((p, k) => { if (signs[k - 1] === 'and') sets.push([]); sets.at(-1).push(p.rule) })
    return join('all', sets.map((s) => join('any', s)))
  }
  const add = (part) => { const { parts, signs } = stack.at(-1); if (parts.length !== signs.length) throw new Error('unread'); parts.push(part) }
  try {
    for (const t of tokens) {
      if (t === '(') { if (stack.at(-1).parts.length !== stack.at(-1).signs.length) throw new Error('unread'); stack.push({ parts: [], signs: [] }) }
      else if (t === ')') { const frame = stack.pop(); if (!stack.length) throw new Error('unread'); add({ bracket: true, rule: close(frame) }) }
      else if (typeof t === 'string') stack.at(-1).signs.push(t)
      else add({ rule: t })
    }
    if (stack.length > 1) throw new Error('unread')
    return close(stack.pop())
  } catch { return { manual: spelled(tokens) } }
}

function table(html) {
  const tokens = cells(html, 'tr').slice(1).flatMap((row) => {
    const [sign, open, test, score, subject, number, , grade, shut] = cells(row, 'td').map(text)
    const code = /^([A-Z]+)-/.exec(subject)?.[1]
    const rule = test ? { manual: `${test}, at least ${score.replace(/^0+(?=\d)/, '')}` } : code ? leaf(`${code} ${number}`, grade) : subject && { manual: `${subject} ${number}${grade && grade !== 'D-' ? ` (${grade} or better)` : ''}` }
    return [sign.toLowerCase(), ...open, rule, ...shut].filter(Boolean)
  })
  return tree(tokens)
}

const CONDITION = /^(?:Course or Test: )?(.*?)(?: Required Credits: ([\d.]+))?(?: Required Courses: (\d+))?(?: Minimum Grade of (\S+))? May (not )?be taken concurrently\.$/
function condition(words) {
  const [, what, credits, courses, grade, not] = CONDITION.exec(words)
  const together = !not || undefined
  const tail = `${grade && grade !== 'D-' ? ` (${grade} or better)` : ''}${together ? ' (may be taken at the same time)' : ''}`
  const amount = credits ? `At least ${+credits} credit${+credits === 1 ? '' : 's'}` : courses && `At least ${courses} course${courses === '1' ? '' : 's'}`
  const range = /^(?:([A-Z]+)-.* )?(\d{5}) to (\d{5})$/.exec(what)
  if (range) return { manual: `${amount ? `${amount} from ` : ''}${range[1] ? `${range[1]} ` : ''}courses numbered ${range[2]} to ${range[3]}${tail}` }
  const [, code, number] = /^([A-Z]+)-.* (null|[A-Z\d]{5})$/.exec(what) ?? []
  if (code && number !== 'null') return amount ? { manual: `${amount} of ${code} ${number}${tail}` } : leaf(`${code} ${number}`, grade, together)
  if (code) return { manual: `${amount ?? 'A course'} in ${code}${tail}` }
  const score = /^(.+?) (\d+) to (\d+)$/.exec(what)
  if (score) return { manual: `${score[1]}, score ${+score[2]} to ${+score[3]}${tail}` }
  return { manual: `${amount ? `${amount}: ` : ''}${what.replace('Course Attributes:', 'A course with the attribute ')}${tail}` }
}

const EACH = /\(|\)|(?:and|or)\b|.+? May (?:not )?be taken concurrently\./y
function tokenize(words) {
  const out = []
  for (let i = 0; i < words.length;) {
    if (words[i] === ' ') { i++; continue }
    EACH.lastIndex = i
    const found = EACH.exec(words)?.[0]
    if (!found) return null
    out.push(/ concurrently\.$/.test(found) ? condition(found) : found)
    i = EACH.lastIndex
  }
  return out
}

/** "Rule: 1: title for a total of 2 conditions A B C End of Rule 1", whose joining words have no brackets to give them an order. */
const counted = (words) => words.replace(/(and|or)?\(?Rule: .+? for a total of (\d+) conditions ?\)?(.+?)End of Rule \w+\.?/g, (_, sign, n, list) => {
  const parts = tokenize(list).map(said)
  return `${sign ? `${sign} ` : ''}(${parts.length > 1 ? `${+n === parts.length ? 'all' : n} of: ` : ''}${parts.join(', ')})`
})

function areas(html) {
  const sets = []
  for (const cell of cells(html, 'td').map(text)) {
    const title = /^Prerequisites:\s*(.*)$/.exec(cell)
    const needs = /^General Requirements:\s*(?:([\d.]+) gpa)?$/.exec(cell)
    if (title) sets.push({ title: title[1], words: '' })
    else if (needs) sets.at(-1).gpa = needs[1]
    else sets.at(-1).words += ` ${cell}`
  }
  const met = new Set()
  return join('all', sets.map(({ title, gpa, words }) => {
    if (/Rule:/.test(words)) return { manual: counted(words).trim() }
    const tokens = tokenize(words)
    if (!tokens) return { manual: words.trim() }
    // The page leaves out the bracket before a test. Only at the start is it certain what else was left out.
    if (tokens[0]?.manual && tokens[1] === ')') tokens.unshift('(')
    if (gpa && /^ 00100 to 59\d{3} May not/.test(words) && tokens.length === 1) { met.add(gpa); return { manual: `Minimum GPA of ${Number.isInteger(+gpa) ? `${+gpa}.0` : gpa}` } }
    // The average of an earlier set is repeated on the sets after it.
    return gpa && !met.has(gpa) ? { manual: `${title} (GPA of at least ${gpa}): ${spelled(tokens)}` } : tree(tokens, true)
  }))
}

/** What has to be done before a course: 'none' when the page says so, else a Rule. */
export function prerequisite(html) {
  if (/No prerequisite information available/.test(html)) return 'none'
  const body = /<table[\s\S]*<\/table>/.exec(html)[0]
  return /cappPreqTable/.test(body) ? areas(body) : table(body)
}

const KINDS = { 'Fields of Study (Major, Minor or Concentration)': ['major, minor or concentration', 'majors, minors or concentrations'], Majors: ['major'], Programs: ['program'], Colleges: ['college'], Cohorts: ['cohort'], Degrees: ['degree'], Campuses: ['campus', 'campuses'], Levels: ['level'] }
/** What every student here is. */
const MET = { Levels: 'Undergraduate', Campuses: 'West Lafayette' }

/** Each class is listed as two halves by hours, so it only gets its plain name when both are there. */
const classes = (names) => unique(names.map((name) => {
  const plain = name.replace(/:? \d.* hours$/, '')
  return names.filter((x) => x.startsWith(plain)).length > 1 ? plain : name.replace(/:? (\d.* hours)$/, ' ($1)')
}))

/** Who may register, as one or more plain sentences, or undefined when every student here may. */
export function restriction(html, max = 300) {
  const limits = []
  let split = ''
  for (const [, type, inner] of html.matchAll(/<span class="(status-bold|detail-popup-indentation)">([\s\S]*?)<\/span>/g)) {
    const words = text(inner)
    if (type === 'status-bold') limits.push({ head: words, names: [] })
    // Banner cuts a name at its commas, and only the last piece carries the code.
    else if (/ \([^()]+\)$/.test(words)) { limits.at(-1).names.push(split + words.replace(/ \([^()]+\)$/, '')); split = '' }
    else split += `${words}, `
  }
  const read = limits.flatMap(({ head, names }) => {
    const [, verb, kind] = /^(Must|Cannot) be enrolled in one of the following (.+?):$/.exec(head) ?? []
    const must = verb === 'Must'
    if (verb && MET[kind] && names.includes(MET[kind]) === must) return []
    const list = kind === 'Classes' ? classes(names) : unique(names)
    const [one, many = `${one}s`] = KINDS[kind] ?? []
    if (kind === 'Classes') return [{ lead: must ? 'Open only to' : 'Not open to', list }]
    if (!verb || !one) return [{ lead: head.replace(/:$/, ''), list }]
    return [{ lead: `${must ? 'Must be in' : 'Not open to'} ${list.length > 1 ? `${must ? 'one of ' : ''}these ${many}` : `this ${one}`}`, list }]
  })
  if (!read.length) return undefined
  const say = (n) => read.map(({ lead, list }) => `${lead}: ${list.slice(0, n).join(list.some((x) => x.includes(', ')) ? '; ' : ', ')}${list.length > n ? ` and ${list.length - n} more` : ''}.`).join(' ')
  let n = Math.max(...read.map((r) => r.list.length))
  while (n > 1 && say(n).length > max) n--
  return say(n)
}

/** Courses to take in the same term unless they are already done. The page lists them without joining words, and all of them count. */
export function corequisite(html) {
  if (/No corequisite course information available/.test(html)) return undefined
  return join('all', cells(html, 'tr').slice(1).map((row) => {
    const [subject, number, title] = cells(row, 'td').map(text)
    const code = /^([A-Z]+)-/.exec(subject)?.[1]
    return code ? { course: `${code} ${number}`, together: true } : { manual: `Taken before or at the same time: ${subject} ${number} ${title}` }
  }))
}
