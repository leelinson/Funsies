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

const UOFT = '[A-Z]{3}[A-Z\\d]\\d{2}[HY]\\d'
const GRADE = `(?:with )?(?:a )?(?:minimum (?:grade|mark) of |at least )?(\\d{2})%(?: or (?:higher|more|above))?(?: in)?`
const TOKEN = new RegExp(`\\s*(?:${GRADE}\\s*(${UOFT})|(${UOFT})\\s*(?:\\(\\s*(?:minimum )?(\\d{2})%\\+?(?: or (?:higher|more))?\\s*\\))?|([()/,;]))`, 'y')
const WORDS = /\s*([^()/,;]+)/y
export function uoftTokens(s) {
  const out = []
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < s.length) {
    const from = TOKEN.lastIndex
    let m = TOKEN.exec(s)
    if (!m) {
      // Words such as "permission of the instructor" are one choice among others, as long as they name no course and join nothing.
      TOKEN.lastIndex = from
      WORDS.lastIndex = from
      m = WORDS.exec(s)
      if (!m || typeof out.at(-1) === 'object' || new RegExp(UOFT).test(m[1]) || /^(and|or|including|with|from|note)\b|^[A-Z]{3}$|:$/.test(m[1].trim())) return null
      TOKEN.lastIndex = WORDS.lastIndex
      out.push({ manual: m[1].trim() })
      continue
    }
    if (m[5]) out.push(m[5])
    else out.push({ course: m[2] ?? m[3], ...((m[1] ?? m[4]) && { min: m[1] ?? m[4] }) })
  }
  return out
}
/** Splits on semicolons outside brackets. */
const clauses = (s) => { let depth = 0; let out = ['']; for (const c of s) { if ('(['.includes(c)) depth++; if (')]'.includes(c)) depth--; if (c === ';' && !depth) out.push(''); else out[out.length - 1] += c } return out.map((x) => x.trim()).filter(Boolean) }
const codesIn = (r) => ('course' in r ? [r.course] : 'manual' in r ? [] : (r.all ?? r.any ?? []).flatMap(codesIn))
/** The calendar often writes "(MAT148H1, MAT149H1/ MAT137Y1)", where the full-year course replaces both halves. */
const HALVES = new RegExp(`\\(\\s*([A-Z]{3}\\d{3}H1),\\s*([A-Z]{3}\\d{3}H1)\\s*/\\s*([A-Z]{3}\\d{3}Y1)\\s*\\)`, 'g')
/** The same slip in a form that can't be untangled safely. */
const CALC = /^MAT1(3[05-7]|4[89]|5[789])/
/** A slash between plain words is part of the sentence, not a choice. */
const wordy = (r) => !('course' in r) && !('manual' in r) && ((!!r.any && !codesIn(r).length) || (r.all ?? r.any).some(wordy))
const suspicious = (r) => !('course' in r) && !('manual' in r) && ((!!r.all && r.all.filter((p) => codesIn(p).some((c) => CALC.test(c))).length > 1 && r.all.some((p) => p.any?.some((x) => 'course' in x && /^MAT1(37|57)Y/.test(x.course)))) || (r.all ?? r.any).some(suspicious))

/** "60% or higher in (A/ B)" asks the same of each. */
const SHARED = new RegExp(`(\\d{2})%(?: or (?:higher|more|above))? in \\(((?:\\s*${UOFT}\\s*/?)+)\\)`, 'g')
const together = (r) => ('course' in r ? { ...r, together: true } : 'manual' in r ? r : { [r.all ? 'all' : 'any']: (r.all ?? r.any).map(together) })

export function uoftRule(words, coreq = '') {
  const plain = words.replace(/\.?\s*(?:Students|Life sciences students) who (?:do not|don't) (?:meet|have)\b[^;]*$/i, '').replace(/ OR /g, ' or ').replace(/ AND /g, ' and ')
  const parts = clauses(plain.replace(/[[{]/g, '(').replace(/[\]}]/g, ')').replace(/\.$/, '')).map((clause) => {
    const tokens = uoftTokens(clause
      // "14.0 credits, including A/ B" asks for the credits and for one of the two.
      .replace(/(credits?),? including (?:one of )?(?=\(|[A-Z]{3}[A-Z\d]\d)/g, '$1, ').replace(/^(?:Successful )?completion of (?=\(|[A-Z]{3}[A-Z\d]\d)/i, '')
      .replace(HALVES, '(($1, $2)/$3)').replace(/,?\s+and\s+(one of\s+)?(?=[A-Z(])/g, ', ').replace(/(?<!,)\s+or\s+(?=[A-Z(]|(?:by )?(?:permission|consent|equivalent))/g, '/')
      .replace(SHARED, (_, min, list) => `(${list.replace(new RegExp(UOFT, 'g'), `$&(${min}%)`)})`))
    const rule = tokens && parse(tokens, [[[','], 'all'], [['/'], 'any']])
    return rule && !suspicious(rule) && !wordy(rule) ? rule : { manual: clause }
  })
  if (coreq) {
    const rule = uoftRule(coreq)
    parts.push('manual' in rule || rule.all?.some((r) => 'manual' in r) ? { manual: `Taken before or at the same time: ${coreq}` } : together(rule))
  }
  return parts.length > 1 ? { all: parts.flatMap((p) => p.all ?? [p]) } : parts[0]
}

const GRADES = '[A-D][+-]?'
const NYU = new RegExp(`^([A-Z]{2,6}\\d?-[A-Z]{2,3} \\d{1,4})(?: with a minimum grade of (${GRADES}))?$`, 'i')
export function nyuRule(words) {
  if (!words) return undefined
  const [, before, along] = /^(.*?)[\s,;.]*(?:\band )?(?:pre-? or )?\bCo-?requisites?:\s*(.+)$/i.exec(words) ?? []
  if (along && !/requisite|\bor$/i.test(before) && !/requisite/i.test(along) && before.split('(').length === before.split(')').length) {
    const parts = [before && nyuRule(before), alongside(along)].filter(Boolean)
    return parts.length > 1 ? { all: parts.flatMap((p) => p.all ?? [p]) } : parts[0]
  }
  const [, min, all] = new RegExp(`^(?:Min(?:imum)? (?:grade )?(?:of )?(${GRADES}) for(?: all req(?:uisite)?s?)?)?[\\s:]*(.*?)\\.?$`, 'i').exec(words)
  const rest = all.replace(/ (and|or) /g, (w) => w.toUpperCase())
  const tokens = []
  for (const piece of rest.split(/(\(|\)|\bAND\b|\bOR\b)/).map((x) => x.trim()).filter(Boolean)) {
    if (/^(\(|\)|AND|OR)$/.test(piece)) tokens.push(piece)
    else if (NYU.test(piece)) { const [, course, own] = NYU.exec(piece); tokens.push({ course, ...((own ?? min) && { min: own ?? min }) }) }
    else tokens.push({ manual: piece })
  }
  // Mixed AND and OR without brackets has no agreed order.
  let depth = 0; const seen = [new Set()]
  for (const t of tokens) { if (t === '(') seen[++depth] = new Set(); else if (t === ')') depth--; else if (typeof t === 'string') (seen[depth] ??= new Set()).add(t); if (seen[depth]?.size > 1) return { manual: words } }
  return parse(tokens, [[['AND'], 'all'], [['OR'], 'any']]) ?? { manual: words }
}
/** Courses to take before or in the same term. */
export function alongside(words) {
  const rule = nyuRule(words)
  return rule && !vague(rule) ? together(rule) : rule && { manual: `Taken before or at the same time: ${words}` }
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
