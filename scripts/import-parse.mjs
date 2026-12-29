// Turns catalogue wording into data. Anything not understood completely stays as the original words.
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', ndash: '-', mdash: '-', hellip: '...', eacute: 'é' }
export const text = (html) => html.replace(/<[^>]+>/g, ' ')
  .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) => (name ? ENTITIES[name] ?? all : String.fromCodePoint(dec ? +dec : parseInt(hex, 16))))
  // The project's copy never uses long dashes, so quoted wording gets a plain one.
  .replace(/\s*[\u2014\u2015]\s*/g, ', ').replace(/[\u200b\u200e\u2060\ufeff]/g, '').replace(/\s+/g, ' ').replace(/ ([,.;:)/])/g, '$1').replace(/\( /g, '(').trim()

export const slug = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** The opening of a description, and whether the official page has more. Descriptions belong to the universities, so only this much is kept. */
export function excerpt(body, max = 260) {
  if (body.length <= max) return [body, false]
  const cut = body.slice(0, max)
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '))
  return [end > 60 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}...`, true]
}

/** Some NYU descriptions open with old teachers' names, "Offered every year. 4 points." The words after it are the description. */
export const nyuBody = (body) => body.replace(/^(?:(?!rerequisite).){0,120}?Offered (?:every|in)[^.]*\. \d points\. (?=\S)/, '')

/** Reads `items` joined by the given operators, loosest first. Returns null when anything is left over. */
function parse(tokens, levels) {
  let at = 0
  const level = (n) => {
    if (n === levels.length) {
      if (tokens[at] === '(') { at++; const inner = level(0); if (tokens[at++] !== ')') throw 0; return inner }
      const t = tokens[at++]
      if (typeof t !== 'object') throw 0
      return t
    }
    const [sign, key] = levels[n]
    const parts = [level(n + 1)]
    while (sign.includes(tokens[at])) { at++; parts.push(level(n + 1)) }
    return parts.length > 1 ? { [key]: parts.flatMap((p) => p[key] ?? [p]) } : parts[0]
  }
  try { const rule = level(0); return at === tokens.length ? rule : null } catch { return null }
}

const UOFT = '[A-Z]{3}[A-Z\\d]\\d{2}[HY]\\d(?![A-Z\\d*])'
const CODE = new RegExp(UOFT)
const at = (source, flags = 'yi') => new RegExp(source, flags)
/** Matches a sticky pattern at one place. */
const eat = (re, s, i) => { re.lastIndex = i; return re.exec(s) }
const HIGHER = '(?: or (?:higher|more|above|better|greater))?'
const COURSE = at(`\\s*(${UOFT})`, 'y')
const OWN = at(`\\s*\\(\\s*(?:with )?(?:an? )?(?:(?:final|minimum) )?(?:(?:grade|mark) )?(?:of )?(?:at least )?(\\d{2})%\\+?${HIGHER}(?: minimum)?\\s*\\)`)
const TRAIL = at(`,?\\s+with (?:an? )?(?:(?:final|minimum) )?(?:grade|mark) of (?:at least )?(\\d{2})%${HIGHER}`)
const EQUIVALENT = at('\\s*\\(or (?:an )?equivalent\\)')
const LEAD = at(`\\s*(?:with )?(?:an? )?(?:(?:final|minimum) )?(?:(?:grade|mark) of )?(?:at least )?(\\d{2})%${HIGHER}(?: in)?\\s+(?=\\(|${UOFT})`)
const LISTED = `(?: any of)?(?: the following)?(?: courses?)?\\s*:?\\s*(?=\\(|${UOFT})`
const PICK = at(`\\s*(?:at least |any |a minimum of )?(?:(one|two|three)(?: courses?)? (?:of|from)|(?:a )?(?:minimum )?(\\d{1,2}\\.\\d) (?:full )?credits?(?: taken)? from|any of)${LISTED}`)
const plainly = (re) => re.source.replace(/(?<!\\)\((?!\?)/g, '(?:')
const NEXT = `\\s*(?:\\((?=[^()]*${UOFT}|\\s*\\()|${UOFT}|${plainly(PICK)}|${plainly(LEAD)}|permission of\\b)`
const LINK = at(`\\s*(?:(,?\\s*including:?)(?=${NEXT})|(,)?\\s*(?:(and|plus|&|\\+)|(or))\\s*(?=[\\s(])|([/,]))`)
const OR_WORDS = at('\\s*(?:[A-Z(\\d]|(?:(?:by|with|the|an?|instructor.?s) )*(?:permission|consent|approval|equivalent|approved|placement|enrol\\w*|registration|instructor|minimum|one|any|at least|as (?:determined|indicated) by)\\b)', 'y')
const LEVELLED = /\bor (?:higher|more|above|better|greater|[A-Z]{3}\b|(?:the )?(?:department|instructor|chair|program)\b)/gi
const codesIn = (r) => ('course' in r ? [r.course] : 'manual' in r ? [] : (r.all ?? r.any ?? r.of).flatMap(codesIn))
const change = (r, fn) => ('course' in r ? fn(r) : 'manual' in r ? r : r.of ? { n: r.n, of: r.of.map((x) => change(x, fn)) } : { [r.all ? 'all' : 'any']: (r.all ?? r.any).map((x) => change(x, fn)) })
const join = (key, parts) => (parts.length > 1 ? { [key]: parts.flatMap((p) => p[key] ?? [p]) } : parts[0])

/** Where the bracket opened at `i` closes, or -1. */
const closing = (s, i) => { let depth = 0; for (; i < s.length; i++) { if (s[i] === '(') depth++; if (s[i] === ')' && !--depth) return i } return -1 }
/** Splits at a pattern outside brackets. */
const split = (s, re) => { const out = []; let depth = 0; let from = 0; for (let i = 0; i < s.length; i++) { if (s[i] === '(') depth++; if (s[i] === ')') depth--; const m = !depth && eat(re, s, i); if (m) { out.push(s.slice(from, i)); from = i + m[0].length; i = from - 1 } } return [...out, s.slice(from)].map((x) => x.trim()).filter(Boolean) }

/** The words from `i` up to a comma, or to a joining word or slash that leads to a course. */
function phrase(s, i) {
  const stop = at(`\\s*(?:,|,?\\s*including:?(?=${NEXT})|(?:/|\\s(?:and|or|plus)\\s)(?=${NEXT}))`)
  let end = i
  for (; end < s.length && !eat(stop, s, end); end++) {
    if (eat(COURSE, s, end)) return null
    if (s[end] === '(') { const close = closing(s, end); if (close < 0 || CODE.test(s.slice(end, close))) return null; end = close }
  }
  const words = s.slice(i, end).trim()
  return !words || /^(?:and|or|including|with|from|note)\b|^[A-Z]{3}$|:$|[)]{2}$/.test(words) || s[end] === '/' && /\b[A-Z]{3}$/.test(words) ? null : { rule: { manual: words }, end }
}

/** One level of brackets: things a student needs, and what joins them. Returns null when it could be read in two ways. */
function read(s) {
  const items = []
  const links = []
  let i = 0
  for (;;) {
    const from = i
    const pick = eat(PICK, s, i)
    if (pick) i = PICK.lastIndex
    const lead = eat(LEAD, s, i)
    if (lead) i = LEAD.lastIndex
    while (s[i] === ' ') i++
    const item = { from, pick, lead: !!lead }
    const course = eat(COURSE, s, i)
    if (course) {
      i = COURSE.lastIndex
      const own = eat(OWN, s, i); if (own) i = OWN.lastIndex
      const trail = !own && eat(TRAIL, s, i); if (trail) i = TRAIL.lastIndex
      const min = (own ?? (trail || lead))?.[1]
      item.trail = !!trail || /^\s*\(minimum/i.test(own?.[0])
      item.rule = { course: course[1], ...(min && { min }) }
      if (eat(EQUIVALENT, s, i)) { i = EQUIVALENT.lastIndex; item.rule = { any: [item.rule, { manual: 'equivalent' }] } }
    } else if (s[i] === '(' && !(pick && !CODE.test(s.slice(i, closing(s, i))))) {
      const close = closing(s, i)
      if (close < 0) return null
      const inner = s.slice(i + 1, close).trim()
      item.bracket = true
      item.rule = (CODE.test(inner) && read(inner)) || { manual: inner.replace(/^or /, '') }
      if (lead) {
        if ('manual' in item.rule) return null
        item.rule = change(item.rule, (c) => ({ course: c.course, min: c.min ?? lead[1] }))
      }
      i = close + 1
    } else {
      const words = !pick && !lead && phrase(s, i)
      if (!words) return null
      item.rule = words.rule
      item.words = true
      i = words.end
    }
    item.end = i
    items.push(item)
    if (!s.slice(i).trim()) break
    const link = eat(LINK, s, i)
    if (!link) return null
    i = LINK.lastIndex
    const [, including, comma, and, or, sign] = link
    if (or && !eat(OR_WORDS, s, i)) return null
    links.push(including ? 'including' : sign ?? `${comma ?? ''}${and ? 'and' : 'or'}`)
  }
  return joined(s, items, links)
}

const COUNTS = { one: 1, two: 2, three: 3 }
/** "1.0 credit from A, B, C": the options, and how many of them. Its list has to end where the wording leaves no doubt. */
function picked(s, items, links) {
  const [first] = items
  let n = 0
  if (first.bracket) { if (links[0]?.endsWith('or') || links[0] === '/') return null }
  else if (links[0] === '/') { while (links[n] === '/' || links[n]?.endsWith('or') && !items[n + 1].words && !items[n + 1].pick) n++ }
  else while (links[n] === ',' || links[n] === '/' && !first.pick[2] && !/two|three/i.test(first.pick[1]) || links[n]?.endsWith('or') && !items[n + 1].words) n++
  // After commas or "or", another "and" could still belong to the list. So could a course after "two of A/ B, C".
  const used = links.slice(0, n)
  if (used.length && !used.includes(',') && links[n] === ',' && !items[n + 1].words && !items[n + 1].counted) return null
  if (used.some((l) => l !== '/') && (links[n]?.endsWith('and') && !used.includes('/') || used.includes(',') && (links[n] === '/' || used.slice(0, -1).some((l) => l.endsWith('or'))))) return null
  const list = items.slice(0, n + 1)
  if (list.some((x) => x.words || x.lead || x.trail || x !== first && x.pick)) return null
  const options = first.bracket ? first.rule.any ?? first.rule.all ?? [first.rule] : list.map((x) => x.rule)
  if (options.some((o) => 'manual' in o)) return null
  const [, count, credits] = first.pick
  const text = s.slice(first.from, list.at(-1).end).trim()
  const each = new Set(options.map((o) => (o.course ? (o.course[6] === 'Y' ? 1 : 0.5) : 0)))
  const need = credits ? +credits / [...each][0] : COUNTS[count?.toLowerCase()] ?? 1
  // Half and full courses mixed, or pairs among them, can't be counted one by one.
  const fair = need === 1 && !credits || each.size === 1 && !each.has(0) && Number.isInteger(need) && need > 0 && need <= options.length
  return { n, item: { counted: true, from: first.from, end: list.at(-1).end, rule: !fair ? { manual: text } : need === 1 ? join('any', options) : { n: need, of: options } } }
}

function joined(s, all, allLinks) {
  let items = [...all]
  const links = [...allLinks]
  if (links[0] === 'including' && items[0].words) {
    const rest = joined(s, items.slice(1), links.slice(1))
    // "10 credits including A, or permission" may excuse the credits too.
    return rest && !rest.any?.some((r) => /permission|consent|approval|equivalent|placement/i.test(r.manual)) && !/ or /.test(items[0].rule.manual.replace(LEVELLED, '')) ? join('all', [items[0].rule, rest]) : null
  }
  if (links.includes('including') || items.some((x, k) => k && links[k - 1] === ',' && /^equivalent/i.test(x.rule.manual))) return null
  // A grade written once beside several courses may be meant for all of them.
  const bare = (x) => !x.words && /"course":"\w+"(?!,"min)/.test(JSON.stringify(x.rule))
  if (items.some((x, k) => (x.lead && items.slice(k + 1).some(bare)) || (x.trail && items.slice(0, k).some(bare)))) return null
  for (let k = items.length - 1; k >= 0; k--) if (items[k].pick) {
    const got = picked(s, items.slice(k), links.slice(k))
    if (!got) return null
    items.splice(k, got.n + 1, got.item)
    links.splice(k, got.n)
  }
  const either = (k) => links[k] === '/' || links[k - 1] === '/' || links.some((l) => l.endsWith('or'))
  const both = links.some((l) => l === ',' || l.endsWith('and'))
  for (const [k, { words, rule }] of items.entries()) if (words && (either(k) && / and |including|\. [A-Z]/.test(rule.manual) || both && / or /.test(rule.manual.replace(LEVELLED, '')))) return null
  for (let k = links.length - 1; k >= 0; k--) if (links[k] === '/') {
    items.splice(k, 2, { ...items[k], words: items[k].words && items[k + 1].words, rule: join('any', [items[k].rule, items[k + 1].rule]) })
    links.splice(k, 1)
  }
  if (!links.some((l) => l.endsWith('or'))) return join('all', items.map((x) => x.rule))
  if (links.every((l) => l.endsWith('or'))) return join('any', items.map((x) => x.rule))
  // Mixed without brackets has no agreed order, except "A/ B, and C or D".
  if (links.some((l) => l !== ',and' && l !== 'or') || items.some((x) => x.words)) return null
  const groups = [[items[0].rule]]
  links.forEach((l, k) => (l === 'or' ? groups.at(-1).push(items[k + 1].rule) : groups.push([items[k + 1].rule])))
  return join('all', groups.map((g) => join('any', g)))
}

/** The calendar often writes "(MAT148H1, MAT149H1/ MAT137Y1)", where the full-year course replaces both halves. */
const HALVES = /\(\s*([A-Z]{3}\d{3}H1),\s*([A-Z]{3}\d{3}H1)\s*\/\s*([A-Z]{3}\d{3}Y1)\s*\)/g
/** The same slip in a form that can't be untangled safely. */
const CALC = /^MAT1(3[05-7]|4[89]|5[789])/
const suspicious = (r) => !('course' in r) && !('manual' in r) && !r.of && ((!!r.all && r.all.filter((p) => codesIn(p).some((c) => CALC.test(c))).length > 1 && r.all.some((p) => p.any?.some((x) => 'course' in x && /^MAT1(37|57)Y/.test(x.course)))) || (r.all ?? r.any).some(suspicious))
const together = (r) => change(r, (c) => ({ ...c, together: true }))

const ADVICE = /^(?:(?:Life sciences )?students who (?:do not|don't) (?:meet|have)\b.*\b(?:encouraged to|should) contact\b|See (?:https?:|the )|For instructions on how to enrol|Note that [A-Z\d]+ may be taken in|This is a problem-solving course)/i
/** Another way in, for some students or with approval. */
const INSTEAD = /^(?:Students may also fulfill this|Students who (?:do not|don't) (?:meet|have)\b|If you do not meet the prerequisites?,|A placement interview is required for those who do not|Enrolment without the above|Prerequisite for (?:Faculty of )?Applied Science|For FASE students)/i
const ALSO = /^(?:(?:Students|A student) must (?:also )?(?:be|have)\b|Students who did not take the prerequisite in\b|(?:Permission|Approval) of\b|Open only to\b|(?:Restricted|Limited) to\b|Further prerequisites\b|Application required|At least one 0\.5 credit must|A minimum of \d+% must|Enrolment is by invitation|All students are required to\b|Before enrolling in a French\b)/i

export function uoftRule(words, coreq = '') {
  const plain = words.replace(/ OR /g, ' or ').replace(/ AND /g, ' and ').replace(/[[{]/g, '(').replace(/[\]}]/g, ')').replace(/\.$/, '')
  const [main = '', ...said] = split(plain, /(?<!\b(?:e\.g|i\.e))\.\s+(?=[A-Z])|\s(?=Prerequisite for (?:Faculty of )?Applied Science)/y)
  // Sentences after the rule are only taken apart when each of them is understood.
  const known = (CODE.test(main) || said.every((x) => ADVICE.test(x))) && said.every((x) => ADVICE.test(x) || INSTEAD.test(x) || ALSO.test(x) && !/\b(?:unless|waive|instead|if)\b/i.test(x))
  const clauses = split(known ? main : plain, /;/y)
  const excuse = clauses.length > 1 && /^or (?:(?:by|with) )?((?:the )?(?:permission|consent|approval) [^.;]+)$/i.exec(clauses.at(-1))
  if (excuse) clauses.pop()
  // "One of the following: A; B; C" is a list, not three demands.
  if (clauses.some((c, k) => /^(?:or|equivalent)\b/i.test(c) || k && /\b(?:following|from)\b[^:]*:/.test(clauses[k - 1]))) return { manual: words }
  let parts = clauses.map((clause) => {
    const rule = read(clause.replace(/^and\s+/, '').replace(new RegExp(`^(?:(?:Successful )?completion of|Open to students who have successfully completed) (?=\\(|${UOFT})`, 'i'), '').replace(HALVES, '(($1, $2)/$3)'))
    return rule && !suspicious(rule) ? rule : { manual: clause }
  })
  if (excuse) parts = [join('any', [join('all', parts), { manual: excuse[1] }])]
  if (known) {
    const also = said.filter((x) => !ADVICE.test(x) && !INSTEAD.test(x))
    const instead = said.filter((x) => !ADVICE.test(x) && INSTEAD.test(x))
    parts.push(...also.map((manual) => ({ manual })))
    if (instead.length) parts = [join('any', [join('all', parts), ...instead.map((manual) => ({ manual }))])]
  }
  if (coreq) {
    const rule = uoftRule(coreq)
    parts.push('manual' in rule || rule.all?.some((r) => 'manual' in r) ? { manual: `Taken before or at the same time: ${coreq}` } : together(rule))
  }
  return parts.length ? join('all', parts) : undefined
}

const GRADES = '[A-D][+-]?'
const NYU_CODE = '[A-Z]{2,6}\\d?-[A-Z]{2,3} \\d{1,4}[A-Z]?'
const NYU = new RegExp(`^(${NYU_CODE})(?: with a minimum grade of (${GRADES}))?$`, 'i')
// A course name: capitalised words that don't sound like a condition, with no "and" that could start another one.
const NAME = `(?!(?:[^(),;]*? )?(?:Grade|Standing|Status|Minimum|Majors?|Minors?|Only|Students?|Placement|Score|Permission|Approval|Exam|GPA|Senior|Junior|Sophomore|Either|Both|One|Two|Three|Recommended|Restrictions?|(?:Anti-|Pre|Co-?)?requisites?)\\b)[A-Z][a-z][\\w:'-]*(?: (?:[A-Z][a-z][\\w:'-]*|[IVX]+|\\d{1,2}|&|of|to|in|the|for|on)(?![\\w-]))*`
const NAMED = [
  [new RegExp(`(^|[,;(] ?|${NYU_CODE}\\)? (?:and|or|AND|OR) |\\) (?:and|or|AND|OR) )${NAME} \\((${NYU_CODE})\\)`, 'g'), '$1$2'],
  [new RegExp(`(${NYU_CODE}) (?:\\(${NAME}\\)|${NAME})(?=$|[,;)]| (?:and|or|AND|OR) (?:\\(|${NYU_CODE}|permission|consent))`, 'g'), '$1'],
]
/** Is a course named in words that were not understood? */
const named = (r) => (r.manual ? new RegExp(NYU_CODE).test(r.manual) : (r.all ?? r.any ?? []).some(named))
/** "A OR B with a minimum grade of C" may mean the grade for both. */
const lastOnly = (r) => { const own = (r.any ?? []).filter((x) => x.course); return own.length > 1 && own.findIndex((x) => x.min) === own.length - 1 || (r.all ?? r.any ?? []).some(lastOnly) }
const balanced = (s) => s.split('(').length === s.split(')').length
/** The wordings that mean the same as the usual "ECON-UA 1 with a minimum grade of C". Returns null when a grade could belong to more than one course. */
function usual(words) {
  let s = words.trim().replace(/\.$/, '')
  const lead = new RegExp(`^(?:an? )?(?:min(?:imum)? )?grade(s)? of (${GRADES})(?: or (?:better|higher))? in (.+)$`, 'i').exec(s) ?? new RegExp(`^()(${GRADES}) or better in (.+)$`).exec(s)
  if (lead) {
    const alone = new RegExp(`^${NYU_CODE}(?!.*${NYU_CODE})`).exec(lead[3])
    if (/grade|better|higher/i.test(lead[3]) || !alone && !lead[1] && !/^\([^()]*\)$/.test(lead[3])) return null
    s = alone ? lead[3].replace(alone[0], `$& with a minimum grade of ${lead[2]}`) : `Min grade ${lead[2]} for all reqs: ${lead[3]}`
  }
  const own = new RegExp(`(${NYU_CODE}) (?:\\((${GRADES}) or (?:better|higher)\\)|with a grade of (${GRADES}) or (?:better|higher))`, 'g')
  for (const m of s.matchAll(own)) if (new RegExp(`${NYU_CODE}(?! (?:with a|\\([A-D]))`).test(s.slice(0, m.index))) return null
  s = s.replace(own, (_, code, a, b) => `${code} with a minimum grade of ${a ?? b}`)
  for (const [re, to] of NAMED) s = s.replace(re, to)
  s = s.replace(new RegExp(`(${NYU_CODE}) \\(or ([^()]+)\\)`, 'g'), '($1 OR $2)').replace(/ AND Prerequisite: (?=\()/g, ' AND ')
  // One stray bracket at the very end changes nothing in a flat list of choices.
  if (/^[^()]*\)$/.test(s) && !/ and |,/i.test(s)) s = s.slice(0, -1)
  return s
}
export function nyuRule(said) {
  if (!said) return undefined
  const words = usual(said)
  if (!words) return { manual: said }
  const [, before, along] = /^(.*?)[\s,;.]*(?:\band )?(?:pre-? or )?\bCo-?requisites?:\s*(.+)$/i.exec(words) ?? []
  if (along && !/requisite|\bor$/i.test(before) && !/requisite/i.test(along) && balanced(before)) {
    const parts = [before && nyuRule(before), alongside(along)].filter(Boolean)
    return parts.length > 1 ? { all: parts.flatMap((p) => p.all ?? [p]) } : parts[0]
  }
  const parts = split(words, /;\s*and\s/iy)
  const excuse = split(words, /;\s*or (?=permission)/iy)
  if (excuse.length === 2) return join('any', [nyuRule(excuse[0]), { manual: excuse[1] }])
  if (parts.length > 1) {
    const rules = parts.map(nyuRule)
    return rules.some((x) => named(x)) ? { manual: said } : join('all', rules)
  }
  const limit = new RegExp(`^(\\([^()]*(?:\\([^()]*\\)[^()]*)*\\)|(?:(?! or ).)+?)(?: AND)? (Restriction: .+)$`, 'i').exec(words)
  if (limit && !new RegExp(NYU_CODE).test(limit[2]) && balanced(limit[1]) && balanced(limit[2])) return join('all', [nyuRule(limit[1]), { manual: limit[2] }])
  const [, min, all] = new RegExp(`^(?:Min(?:imum)? (?:grade )?(?:of )?(${GRADES}) for(?: all req(?:uisite)?s?)?)?[\\s:]*(.*?)\\.?$`, 'i').exec(words)
  const rest = all.replace(/ (and|or) /g, (w) => w.toUpperCase())
  const tokens = []
  const comma = new RegExp(`(?<=${NYU_CODE}|[)]),\\s*(?=(?:AND|OR)\\b)|(?<=${NYU_CODE}|[)])(,)\\s*(?=[(]|${NYU_CODE})|(\\(|\\)|\\bAND\\b|\\bOR\\b)`)
  for (const piece of rest.split(comma).map((x) => x?.trim()).filter(Boolean)) {
    if (/^(\(|\)|,|AND|OR)$/.test(piece)) tokens.push(piece)
    else if (NYU.test(piece)) { const [, course, own] = NYU.exec(piece); tokens.push({ course, ...((own ?? min) && { min: own ?? min }) }) }
    else tokens.push({ manual: piece })
  }
  if (tokens.some((t) => named(t) && /\b(?:grades? of \S+|better|higher) in\b/i.test(t.manual)) && tokens.some((t) => t.course && !t.min)) return { manual: said }
  // Mixed AND and OR without brackets has no agreed order.
  // Commas mean what the one joining word beside them means, and "A, B, or permission" may excuse both courses.
  const open = [{ signs: new Set() }]
  for (const [k, t] of tokens.entries()) {
    if (t === '(') open.push({ signs: new Set() })
    else if (typeof t === 'object') open.at(-1).words ||= 'manual' in t
    if (t === ')' || k === tokens.length - 1) {
      const { signs, commas = [], words: loose } = t === ')' ? open.pop() : open.at(-1)
      if (!open.length || signs.size > 1 || commas.length && (!signs.size || signs.has('OR') && loose)) return { manual: said }
      for (const c of commas) tokens[c] = [...signs][0]
    } else if (t === ',') (open.at(-1).commas ??= []).push(k)
    else if (/^(AND|OR)$/.test(t)) open.at(-1).signs.add(t)
  }
  const rule = parse(tokens, [[['AND'], 'all'], [['OR'], 'any']])
  return rule && !lastOnly(rule) ? rule : { manual: said }
}
/** Courses to take before or in the same term. */
export function alongside(words) {
  const rule = nyuRule(words)
  // A list with lettered lab parts names a whole block, sometimes with the course itself in it.
  return rule && !vague(rule) && !(rule.all && codesIn(rule).some((x) => /[A-Z]$/.test(x))) ? together(rule) : rule && { manual: `Taken before or at the same time: ${words}` }
}
const vague = (r) => 'manual' in r || (r.all ?? r.any ?? []).some(vague)

/** What a description says about prerequisites when the page has no field for them: 'none', a rule, or undefined when it never mentions them. */
export function stated(body) {
  const found = (body.match(/[^.|]*\b(?:pre|co)-?requis[^.|]*(?:\.(?=\d)[^.|]*)*/gi) ?? []).map((x) => x.split(/ Fulfillment\b/)[0].trim())
    .filter((x) => !/(?:is|as) (?:not )?(?:a|the) (?:prerequisite|requirement)[^:]* (?:for|to)\b/i.test(x))
  if (!found.length) return undefined
  const said = found.join('. ')
  const [, words] = found.length === 1 && /^\W*pre-?requisites?\s*(?:\(s\))?\s*:\s*(.+)$/i.exec(said) || []
  if (/^\W*none\W*$/i.test(words ?? '') || /\b(?:no|not have any|without) (?:pre- or co-?|pre-?)requisites?\b/i.test(said)) return 'none'
  const rule = words && nyuRule(words)
  // Words without a course are one sentence, and a bare number is half of a course code.
  return rule && /"course"/.test(JSON.stringify(rule)) && !/"manual":"\W*\d*\W*"/.test(JSON.stringify(rule)) ? rule : { manual: said.slice(0, 400) }
}

/** A limit on who may register, which is separate from prerequisites. */
export const restriction = (body) => /(?:^|[.|]\s*)((?:(?!requisit)[^.|])*\b(?:open only to|only open to|restricted to (?:\w+ ){0,6}(?:students|majors|minors|juniors|seniors)|not open to|limited to (?:\w+ ){0,3}(?:students|majors|juniors|seniors)|(?:requires|by) permission of)\b[^.|]*)/i.exec(body)?.[1].trim().replace(/^Restriction: (.)/, (_, a) => a.toUpperCase()).slice(0, 300)
